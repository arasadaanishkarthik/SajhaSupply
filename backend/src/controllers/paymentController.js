import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import PaymentTransaction from '../models/PaymentTransaction.js';
import { createNotification } from '../services/notificationService.js';
import { recordAudit } from '../services/auditService.js';
import { demoFilterForUser } from '../utils/demoConfig.js';

let customGatewayCreatorForTest = null;

export function setPaymentGatewayForTest(fn) {
  customGatewayCreatorForTest = fn;
}

export function isPaymentGatewayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function getPaymentConfig(req, res) {
  res.json({
    success: true,
    message: 'Payment gateway configuration',
    data: {
      configured: isPaymentGatewayConfigured(),
      provider: isPaymentGatewayConfigured() ? 'razorpay' : null,
      keyId: isPaymentGatewayConfigured() ? process.env.RAZORPAY_KEY_ID : null,
      currency: 'INR',
      offlineSettlementSupported: true,
    },
  });
}

export async function listPaymentTransactions(req, res) {
  const filter = { ...demoFilterForUser(req.user) };
  if (req.user.role === 'shopkeeper') filter.userId = req.user._id;
  else if (req.user.role === 'supplier') filter.supplierUserId = req.user._id;
  else if (req.user.role !== 'admin') {
    return res.json({ success: true, message: 'Transactions fetched', data: [] });
  }

  const items = await PaymentTransaction.find(filter)
    .populate('orderId', 'orderNumber totalAmount status paymentStatus')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  return res.json({
    success: true,
    message: 'Transactions fetched',
    data: items.map((t) => ({ ...t, id: t._id.toString() })),
  });
}

export async function createPaymentOrder(req, res) {
  if (!isPaymentGatewayConfigured() && !customGatewayCreatorForTest) {
    return res.status(503).json({
      success: false,
      code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
      message: 'Live online payment gateway credentials are not configured on this server. Use invoice / cash-on-delivery settlement.',
    });
  }

  const { orderId } = req.body;
  if (!mongoose.isValidObjectId(orderId)) {
    return res.status(400).json({ success: false, message: 'Invalid orderId' });
  }

  const order = await Order.findOne({ _id: orderId, ...demoFilterForUser(req.user) });
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
  if (req.user.role !== 'admin' && !order.shopkeeperId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'You can only pay for your own orders' });
  }
  if (order.paymentStatus === 'paid') {
    return res.status(409).json({ success: false, code: 'ALREADY_PAID', message: 'This order has already been paid.' });
  }
  if (['rejected', 'cancelled'].includes(order.status)) {
    return res.status(409).json({ success: false, message: 'Cancelled or rejected orders cannot be paid.' });
  }

  const amountPaise = Math.round(Number(order.totalAmount || 0) * 100);
  if (amountPaise <= 0) {
    return res.status(400).json({ success: false, message: 'Invalid order total for payment.' });
  }

  let gatewayOrder;
  if (customGatewayCreatorForTest) {
    gatewayOrder = await customGatewayCreatorForTest({ amountPaise, currency: 'INR', receipt: order.orderNumber });
  } else {
    const authHeader = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const resp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: order.orderNumber,
      }),
    });
    if (!resp.ok) {
      return res.status(502).json({ success: false, message: 'Payment gateway could not initialize checkout order.' });
    }
    gatewayOrder = await resp.json();
  }

  const tx = await PaymentTransaction.create({
    orderId: order._id,
    userId: req.user._id,
    supplierUserId: order.supplierUserId || null,
    provider: 'razorpay',
    gatewayOrderId: gatewayOrder.id,
    amount: order.totalAmount,
    currency: 'INR',
    status: 'created',
    isDemo: Boolean(req.user.isDemo),
  });

  return res.status(201).json({
    success: true,
    message: 'Payment order initialized',
    data: {
      transactionId: tx._id.toString(),
      gatewayOrderId: gatewayOrder.id,
      amount: order.totalAmount,
      amountPaise,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID || null,
    },
  });
}

async function finalizePaidTransaction({ gatewayOrderId, gatewayPaymentId, verifiedVia, actor = null }) {
  const existingPaid = await PaymentTransaction.findOne({ gatewayPaymentId });
  if (existingPaid && existingPaid.status === 'paid') {
    return { transaction: existingPaid, duplicate: true };
  }

  const tx = await PaymentTransaction.findOne({ gatewayOrderId });
  if (!tx) return null;

  if (tx.status === 'paid') {
    return { transaction: tx, duplicate: true };
  }

  tx.gatewayPaymentId = gatewayPaymentId;
  tx.status = 'paid';
  tx.verifiedVia = verifiedVia;
  await tx.save();

  const order = await Order.findById(tx.orderId);
  if (order && order.paymentStatus !== 'paid') {
    order.paymentStatus = 'paid';
    order.statusHistory.push({
      status: order.status,
      note: `Payment verified (${gatewayPaymentId})`,
      updatedBy: actor?._id || tx.userId,
    });
    await order.save();

    await createNotification({
      userId: order.shopkeeperId,
      type: 'payment_paid',
      title: `Payment confirmed for ${order.orderNumber}`,
      message: `₹${tx.amount.toLocaleString()} received and verified.`,
      metadata: { entityType: 'order', entityId: order._id.toString(), link: '/dashboard/shopkeeper/payments' },
      isDemo: order.isDemo,
    });
    if (order.supplierUserId) {
      await createNotification({
        userId: order.supplierUserId,
        type: 'payment_paid',
        title: `Payment received: ${order.orderNumber}`,
        message: `Buyer payment of ₹${tx.amount.toLocaleString()} verified.`,
        metadata: { entityType: 'order', entityId: order._id.toString(), link: '/dashboard/supplier/orders' },
        isDemo: order.isDemo,
      });
    }
  }

  await recordAudit({
    actor: actor || { _id: tx.userId, name: 'Payment Gateway', role: 'system', isDemo: tx.isDemo },
    action: 'PAYMENT_VERIFIED',
    targetType: 'payment',
    targetId: tx._id,
    details: { orderId: tx.orderId.toString(), gatewayOrderId, gatewayPaymentId, verifiedVia },
  });

  return { transaction: tx, duplicate: false };
}

export async function verifyPaymentSignature(req, res) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    return res.status(503).json({
      success: false,
      code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
      message: 'Payment verification secret is not configured on this server.',
    });
  }

  const { gatewayOrderId, gatewayPaymentId, signature } = req.body;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${gatewayOrderId}|${gatewayPaymentId}`)
    .digest('hex');

  const sigBuf = Buffer.from(String(signature || ''), 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return res.status(400).json({ success: false, message: 'Invalid payment signature' });
  }

  const result = await finalizePaidTransaction({
    gatewayOrderId,
    gatewayPaymentId,
    verifiedVia: 'client_signature',
    actor: req.user,
  });

  if (!result) {
    return res.status(404).json({ success: false, message: 'Payment transaction record not found' });
  }

  return res.json({
    success: true,
    message: result.duplicate ? 'Payment already recorded' : 'Payment verified successfully',
    data: { ...result.transaction.toObject(), id: result.transaction._id.toString() },
  });
}

export async function handlePaymentWebhook(req, res) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return res.status(503).json({ success: false, message: 'Webhook secret not configured' });
  }

  const signature = req.get('x-razorpay-signature') || '';
  const payloadStr = req.rawBody || JSON.stringify(req.body || {});
  const expected = crypto.createHmac('sha256', webhookSecret).update(payloadStr).digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return res.status(401).json({ success: false, message: 'Invalid webhook signature' });
  }

  const paymentEntity = req.body?.payload?.payment?.entity;
  if (req.body?.event === 'payment.captured' && paymentEntity?.order_id && paymentEntity?.id) {
    await finalizePaidTransaction({
      gatewayOrderId: paymentEntity.order_id,
      gatewayPaymentId: paymentEntity.id,
      verifiedVia: 'webhook',
    });
  }

  return res.json({ success: true, received: true });
}
