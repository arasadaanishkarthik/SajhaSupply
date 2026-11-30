import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Invoice from '../models/Invoice.js';
import Delivery from '../models/Delivery.js';
import User from '../models/User.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { calculateDeliveryCharge, computeUnitPriceForQty } from '../utils/pricing.js';
import { createNotification } from '../services/notificationService.js';
import { emitToUsers } from '../services/socketService.js';
import { isPartnerVerified } from '../utils/userStatus.js';
import { recordAudit } from '../services/auditService.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function makeCode(prefix) {
  return `${prefix}-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;
}

export async function checkoutCart(req, res) {
  const { deliveryMode = 'individual', deliveryAddress = '' } = req.body;
  const cart = await Cart.findOne({ userId: req.user._id }).populate('items.productId');
  if (!cart || !cart.items.length) {
    return res.status(400).json({ success: false, message: 'Your cart is empty' });
  }

  const bySupplier = new Map();
  for (const entry of cart.items) {
    const prod = entry.productId;
    if (!prod || !prod.isAvailable || prod.moderationStatus === 'removed') {
      return res.status(409).json({ success: false, message: 'One or more products in your cart are unavailable' });
    }
    if (Boolean(prod.isDemo) !== Boolean(req.user.isDemo)) {
      return res.status(403).json({ success: false, message: 'Cross-environment cart checkout is forbidden' });
    }
    const moq = Number(prod.minimumOrderQuantity ?? 1);
    if (moq > 1 && entry.quantity < moq) {
      return res.status(409).json({
        success: false,
        code: 'MOQ_NOT_MET',
        message: `Minimum order quantity for ${prod.name} is ${moq} ${prod.unit}`,
      });
    }
    if (entry.quantity > prod.availableStock) {
      return res.status(409).json({ success: false, message: `Insufficient stock for ${prod.name}` });
    }
    const supKey = (prod.supplierUserId || prod.supplierId || 'default').toString();
    if (!bySupplier.has(supKey)) bySupplier.set(supKey, []);
    bySupplier.get(supKey).push({ product: prod, quantity: entry.quantity });
  }

  // Validate supplier minimum order values before reserving stock
  for (const entries of bySupplier.values()) {
    const firstProd = entries[0].product;
    const supplierDoc = firstProd.supplierUserId ? await User.findById(firstProd.supplierUserId).lean() : null;
    if (supplierDoc?.minOrderValue > 0) {
      const supSubtotal = entries.reduce((sum, { product, quantity }) => {
        const pricing = computeUnitPriceForQty(product, quantity);
        return sum + pricing.appliedUnitPrice * quantity;
      }, 0);
      if (supSubtotal < supplierDoc.minOrderValue) {
        return res.status(409).json({
          success: false,
          code: 'MIN_ORDER_VALUE_NOT_MET',
          message: `Minimum order value for ${supplierDoc.company || supplierDoc.name} is ₹${supplierDoc.minOrderValue}`,
        });
      }
    }
  }

  // Reserve stock atomically per item with full rollback if any fails
  const reserved = [];
  const createdOrderIds = [];
  const createdInvoiceIds = [];
  const createdDeliveryIds = [];

  async function rollbackCheckout() {
    for (const prev of reserved) {
      await Product.updateOne({ _id: prev.productId }, { $inc: { availableStock: prev.quantity } }).catch(() => {});
    }
    if (createdOrderIds.length) await Order.deleteMany({ _id: { $in: createdOrderIds } }).catch(() => {});
    if (createdInvoiceIds.length) await Invoice.deleteMany({ _id: { $in: createdInvoiceIds } }).catch(() => {});
    if (createdDeliveryIds.length) await Delivery.deleteMany({ _id: { $in: createdDeliveryIds } }).catch(() => {});
  }

  for (const entries of bySupplier.values()) {
    for (const item of entries) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.product._id, availableStock: { $gte: item.quantity } },
        { $inc: { availableStock: -item.quantity } },
        { new: true },
      );
      if (!updated) {
        await rollbackCheckout();
        return res.status(409).json({ success: false, message: `Insufficient stock for ${item.product.name}` });
      }
      reserved.push({ productId: item.product._id, quantity: item.quantity, updatedProduct: updated });
    }
  }

  const createdOrders = [];
  try {
    for (const [, entries] of bySupplier.entries()) {
      const firstProd = entries[0].product;
      const supplierDoc = firstProd.supplierUserId ? await User.findById(firstProd.supplierUserId).lean() : null;

      const orderItems = entries.map(({ product, quantity }) => {
        const pricing = computeUnitPriceForQty(product, quantity);
        const lineTotal = pricing.appliedUnitPrice * quantity;
        const retailTotal = pricing.retailUnitPrice * quantity;
        return {
          productId: product._id,
          productName: product.name,
          productVariant: product.variant || '',
          unit: product.unit || 'unit',
          quantity,
          fulfilledQuantity: 0,
          retailUnitPrice: pricing.retailUnitPrice,
          unitPrice: pricing.appliedUnitPrice,
          lineTotal,
          savings: Math.max(0, retailTotal - lineTotal),
        };
      });

      const subtotalAmount = orderItems.reduce((sum, i) => sum + i.lineTotal, 0);
      const totalSavings = orderItems.reduce((sum, i) => sum + i.savings, 0);
      const deliveryCharge = calculateDeliveryCharge(subtotalAmount, deliveryMode);
      const orderNumber = makeCode('ORD');
      const invoiceNo = makeCode('INV');

      const order = await Order.create({
        orderNumber,
        orderType: 'individual',
        shopkeeperId: req.user._id,
        shopkeeperName: req.user.name,
        shopName: req.user.shopName || '',
        village: req.user.village || 'Rampur',
        district: req.user.district || '',
        state: req.user.state || '',
        deliveryAddress: deliveryAddress || req.user.address || `${req.user.shopName || req.user.name}, ${req.user.village || 'Village Hub'}`,
        supplierId: firstProd.supplierId || '',
        supplierUserId: firstProd.supplierUserId || null,
        supplierName: firstProd.supplier || supplierDoc?.company || 'Verified Supplier',
        items: orderItems,
        subtotalAmount,
        deliveryCharge,
        totalAmount: subtotalAmount + deliveryCharge,
        totalSavings,
        deliveryMode,
        status: 'pending',
        paymentStatus: req.user.isDemo ? 'demo' : 'pending',
        invoiceNo,
        statusHistory: [{ status: 'pending', note: 'Order placed by shopkeeper', updatedBy: req.user._id }],
        isDemo: Boolean(req.user.isDemo),
      });
      createdOrderIds.push(order._id);

      const invoice = await Invoice.create({
        invoiceNo,
        orderId: order._id,
        shopkeeperId: req.user._id,
        supplierUserId: firstProd.supplierUserId || null,
        orderType: 'individual',
        buyerDetails: {
          name: req.user.name,
          shopName: req.user.shopName || '',
          village: req.user.village || '',
          district: req.user.district || '',
          state: req.user.state || '',
          phone: req.user.phone || '',
          email: req.user.email,
          gstNumber: req.user.gstNumber || '',
        },
        sellerDetails: {
          name: supplierDoc?.name || firstProd.supplier || 'Supplier',
          company: supplierDoc?.company || firstProd.supplier || '',
          location: supplierDoc?.location || firstProd.location || '',
          phone: supplierDoc?.phone || '',
          email: supplierDoc?.email || '',
          gstNumber: supplierDoc?.gstNumber || '',
        },
        items: orderItems,
        subtotalAmount,
        deliveryCharge,
        totalAmount: order.totalAmount,
        totalSavings,
        isDemo: Boolean(req.user.isDemo),
      });
      createdInvoiceIds.push(invoice._id);

      const totalUnits = orderItems.reduce((sum, i) => sum + i.quantity, 0);
      const delivery = await Delivery.create({
        taskCode: makeCode('DEL'),
        orderId: order._id,
        orderIds: [order._id],
        deliveryMode,
        supplierUserId: firstProd.supplierUserId || null,
        shopkeeperId: req.user._id,
        productSummary: orderItems.map((i) => `${i.productName} x${i.quantity}`).join(', '),
        totalUnits,
        pickupLocation: supplierDoc?.location || firstProd.location || 'Supplier Depot',
        pickupAddress: supplierDoc?.address || supplierDoc?.location || 'Supplier Warehouse',
        dropLocation: `${req.user.village || 'Village'} (${req.user.shopName || req.user.name})`,
        dropAddress: order.deliveryAddress,
        village: req.user.village || 'Rampur',
        status: 'pending_assignment',
        timeline: [{ status: 'pending_assignment', label: 'Awaiting Supplier Acceptance & Dispatch' }],
        isDemo: Boolean(req.user.isDemo),
      });
      createdDeliveryIds.push(delivery._id);

      order.invoiceId = invoice._id;
      order.deliveryId = delivery._id;
      await order.save();
      createdOrders.push(order);

      if (firstProd.supplierUserId) {
        await createNotification({
          userId: firstProd.supplierUserId,
          type: 'new_order',
          title: `New order ${orderNumber}`,
          message: `${req.user.name} placed an order worth ₹${order.totalAmount.toLocaleString()}.`,
          metadata: { entityType: 'order', entityId: order._id.toString(), link: '/dashboard/supplier/orders' },
          isDemo: order.isDemo,
        });
      }
      await createNotification({
        userId: req.user._id,
        type: 'new_order',
        title: `Order placed: ${orderNumber}`,
        message: `Your order for ₹${order.totalAmount.toLocaleString()} is awaiting supplier confirmation.`,
        metadata: { entityType: 'order', entityId: order._id.toString(), link: '/dashboard/shopkeeper/tracking' },
        isDemo: order.isDemo,
      });
    }
  } catch (err) {
    await rollbackCheckout();
    throw err;
  }

  for (const resv of reserved) {
    const p = resv.updatedProduct;
    if (p.availableStock <= p.lowStockThreshold && p.supplierUserId) {
      await createNotification({
        userId: p.supplierUserId,
        type: 'stock_alert',
        title: `Low stock alert: ${p.name}`,
        message: `Only ${p.availableStock} ${p.unit} remaining.`,
        metadata: { entityType: 'product', entityId: p._id.toString(), link: '/dashboard/supplier/inventory' },
        isDemo: p.isDemo,
      });
    }
  }

  cart.items = [];
  await cart.save();

  res.status(201).json({
    success: true,
    message: `Checkout complete. ${createdOrders.length} order(s) created.`,
    data: { orders: createdOrders },
  });
}

export async function listOrders(req, res) {
  if (req.user.role === 'supplier' && !isPartnerVerified(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_NOT_VERIFIED',
      message: 'Your supplier account is awaiting admin verification.',
    });
  }
  const { status, orderType, page, limit } = req.query;
  const query = { ...demoFilterForUser(req.user) };

  if (req.user.role === 'shopkeeper') query.shopkeeperId = req.user._id;
  else if (req.user.role === 'supplier') query.supplierUserId = req.user._id;
  else if (req.user.role === 'delivery') {
    const tasks = await Delivery.find({ deliveryPartnerId: req.user._id }).select('orderId orderIds').lean();
    const ids = tasks.flatMap((t) => [t.orderId, ...(t.orderIds || [])]).filter(Boolean);
    query._id = { $in: ids };
  }

  if (status && status !== 'all') query.status = status;
  if (orderType && orderType !== 'all') query.orderType = orderType;

  const hasPaging = page !== undefined || limit !== undefined;
  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = hasPaging ? Math.min(100, Math.max(1, Number(limit) || 20)) : 200;
  const skip = hasPaging ? (parsedPage - 1) * parsedLimit : 0;

  const [orders, total] = await Promise.all([
    Order.find(query).sort({ createdAt: -1 }).skip(skip).limit(parsedLimit).lean(),
    Order.countDocuments(query),
  ]);

  res.json({
    success: true,
    message: 'Orders fetched',
    data: orders.map((o) => ({ ...o, id: o._id.toString() })),
    meta: { page: parsedPage, limit: parsedLimit, total, totalPages: Math.max(1, Math.ceil(total / parsedLimit)) },
  });
}

export async function getOrder(req, res) {
  if (req.user.role === 'supplier' && !isPartnerVerified(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_NOT_VERIFIED',
      message: 'Your supplier account is awaiting admin verification.',
    });
  }
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Order not found' });
  }
  const order = await Order.findById(req.params.id).lean();
  if (!order || Boolean(order.isDemo) !== Boolean(req.user.isDemo)) {
    return res.status(404).json({ success: false, message: 'Order not found' });
  }
  const allowed =
    req.user.role === 'admin' ||
    order.shopkeeperId?.toString() === req.user._id.toString() ||
    order.supplierUserId?.toString() === req.user._id.toString();
  if (!allowed) return res.status(403).json({ success: false, message: 'Access forbidden' });

  res.json({ success: true, message: 'Order fetched', data: { ...order, id: order._id.toString() } });
}

export async function supplierOrderAction(req, res) {
  const { status, note = '', fulfilledQuantities = {} } = req.body;
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Order not found' });
  }
  const order = await Order.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  if (req.user.role !== 'admin' && !order.supplierUserId?.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'You can only update your own orders' });
  }

  const validTransitions = {
    pending: ['accepted', 'confirmed', 'rejected', 'partially_fulfilled'],
    accepted: ['processing', 'preparing', 'ready_for_pickup', 'dispatched', 'partially_fulfilled', 'cancelled'],
    confirmed: ['preparing', 'processing', 'ready_for_pickup', 'dispatched', 'cancelled'],
    preparing: ['ready_for_pickup', 'processing', 'dispatched', 'cancelled'],
    ready_for_pickup: ['picked_up', 'dispatched', 'delivered', 'completed'],
    partially_fulfilled: ['processing', 'preparing', 'ready_for_pickup', 'dispatched'],
    processing: ['ready_for_pickup', 'dispatched'],
    dispatched: ['picked_up', 'delivered', 'completed'],
    picked_up: ['delivered', 'completed'],
    delivered: ['completed'],
  };

  if (!validTransitions[order.status]?.includes(status)) {
    return res.status(409).json({ success: false, message: `Invalid status transition from ${order.status} to ${status}` });
  }

  if (status === 'rejected' || status === 'cancelled') {
    for (const item of order.items) {
      await Product.updateOne({ _id: item.productId }, { $inc: { availableStock: item.quantity } });
    }
    if (order.deliveryId) {
      await Delivery.updateOne({ _id: order.deliveryId }, { $set: { status: 'cancelled' } });
    }
  }

  if (status === 'partially_fulfilled') {
    let nextSubtotal = 0;
    let nextSavings = 0;

    for (const item of order.items) {
      const provided = fulfilledQuantities[item.productId.toString()];
      const nextFulfilled =
        provided !== undefined
          ? Math.max(0, Math.min(item.quantity, Number(provided)))
          : item.quantity;

      const previousReserved = item.fulfilledQuantity > 0 ? item.fulfilledQuantity : item.quantity;
      const restoreDelta = previousReserved - nextFulfilled;
      if (restoreDelta > 0) {
        await Product.updateOne({ _id: item.productId }, { $inc: { availableStock: restoreDelta } });
      }

      item.fulfilledQuantity = nextFulfilled;
      item.lineTotal = item.unitPrice * nextFulfilled;
      item.savings = Math.max(0, ((item.retailUnitPrice || item.unitPrice) - item.unitPrice) * nextFulfilled);
      nextSubtotal += item.lineTotal;
      nextSavings += item.savings;
    }

    order.subtotalAmount = nextSubtotal;
    order.totalSavings = nextSavings;
    order.totalAmount = nextSubtotal + (order.deliveryCharge || 0);

    if (order.invoiceId) {
      await Invoice.updateOne(
        { _id: order.invoiceId },
        {
          $set: {
            items: order.items,
            subtotalAmount: order.subtotalAmount,
            totalSavings: order.totalSavings,
            totalAmount: order.totalAmount,
          },
        },
      );
    }
  } else if (status === 'accepted' || status === 'processing' || status === 'dispatched') {
    for (const item of order.items) {
      if (!item.fulfilledQuantity) item.fulfilledQuantity = item.quantity;
    }
  }

  order.status = status;
  order.statusHistory.push({
    status,
    note: note || `Order ${status.replace('_', ' ')} by supplier`,
    updatedBy: req.user._id,
  });
  await order.save();

  const typeMap = {
    accepted: 'order_accepted',
    rejected: 'order_rejected',
    processing: 'order_processing',
    dispatched: 'order_dispatched',
    partially_fulfilled: 'order_processing',
  };

  await createNotification({
    userId: order.shopkeeperId,
    type: typeMap[status] || 'order_processing',
    title: `Order ${order.orderNumber}: ${status.replace('_', ' ')}`,
    message: note || `Your order status changed to ${status.replace('_', ' ')}.`,
    metadata: { entityType: 'order', entityId: order._id.toString(), link: '/dashboard/shopkeeper/tracking' },
    isDemo: order.isDemo,
  });

  await recordAudit({
    actor: req.user,
    action: 'ORDER_STATUS_UPDATED',
    targetType: 'order',
    targetId: order._id,
    details: { orderNumber: order.orderNumber, status, note },
  });

  res.json({ success: true, message: `Order updated to ${status}`, data: { ...order.toObject(), id: order._id.toString() } });
}

export async function cancelOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Order not found' });
  }
  const order = await Order.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  if (req.user.role !== 'admin' && !order.shopkeeperId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'Access forbidden' });
  }
  if (!['pending', 'accepted'].includes(order.status)) {
    return res.status(409).json({ success: false, message: 'Orders already in processing or transit cannot be cancelled' });
  }

  for (const item of order.items) {
    await Product.updateOne({ _id: item.productId }, { $inc: { availableStock: item.quantity } });
  }
  if (order.deliveryId) {
    await Delivery.updateOne({ _id: order.deliveryId }, { $set: { status: 'cancelled' } });
  }

  order.status = 'cancelled';
  order.statusHistory.push({ status: 'cancelled', note: req.body.reason || 'Cancelled by shopkeeper', updatedBy: req.user._id });
  await order.save();

  if (order.supplierUserId) {
    await createNotification({
      userId: order.supplierUserId,
      type: 'order_cancelled',
      title: `Order cancelled: ${order.orderNumber}`,
      message: `${req.user.name} cancelled order ${order.orderNumber}.`,
      metadata: { entityType: 'order', entityId: order._id.toString(), link: '/dashboard/supplier/orders' },
      isDemo: order.isDemo,
    });
  }

  res.json({ success: true, message: 'Order cancelled', data: { ...order.toObject(), id: order._id.toString() } });
}

export async function getInvoice(req, res) {
  if (req.user.role === 'supplier' && !isPartnerVerified(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_NOT_VERIFIED',
      message: 'Your supplier account is awaiting admin verification.',
    });
  }
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Order not found' });
  }
  const order = await Order.findById(req.params.id).lean();
  if (!order || Boolean(order.isDemo) !== Boolean(req.user.isDemo)) {
    return res.status(404).json({ success: false, message: 'Order not found' });
  }
  const allowed =
    req.user.role === 'admin' ||
    order.shopkeeperId?.toString() === req.user._id.toString() ||
    order.supplierUserId?.toString() === req.user._id.toString();
  if (!allowed) return res.status(403).json({ success: false, message: 'Access forbidden' });

  const invoice = await Invoice.findOne({ orderId: order._id }).lean();
  if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });

  if (req.query.format === 'html') {
    const rows = (invoice.items || [])
      .map((i) => {
        const qtyDisplay = i.fulfilledQuantity > 0 && i.fulfilledQuantity < i.quantity
          ? `${i.fulfilledQuantity} / ${i.quantity}`
          : `${i.quantity}`;
        return `<tr><td>${escapeHtml(i.productName)} (${escapeHtml(i.productVariant || i.unit)})</td><td>${escapeHtml(qtyDisplay)}</td><td>₹${escapeHtml(i.unitPrice)}</td><td>₹${escapeHtml(i.lineTotal)}</td></tr>`;
      })
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(invoice.invoiceNo)}</title>
<style>body{font-family:Arial,sans-serif;padding:32px;color:#17251F}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ddd;padding:10px;text-align:left}th{background:#E8F2EA}</style></head>
<body><h1>SajhaSupply Tax & Procurement Invoice</h1><p><strong>Invoice No:</strong> ${escapeHtml(invoice.invoiceNo)} · <strong>Type:</strong> ${escapeHtml(invoice.orderType)}${invoice.isDemo ? ' (DEMO)' : ''}</p>
<p><strong>Buyer:</strong> ${escapeHtml(invoice.buyerDetails?.name || '')} (${escapeHtml(invoice.buyerDetails?.shopName || '')}, ${escapeHtml(invoice.buyerDetails?.village || '')})${invoice.buyerDetails?.gstNumber ? ` · <strong>GSTIN:</strong> ${escapeHtml(invoice.buyerDetails.gstNumber)}` : ''}</p>
<p><strong>Seller:</strong> ${escapeHtml(invoice.sellerDetails?.company || invoice.sellerDetails?.name || '')}${invoice.sellerDetails?.gstNumber ? ` · <strong>GSTIN:</strong> ${escapeHtml(invoice.sellerDetails.gstNumber)}` : ''}</p>
<table><thead><tr><th>Item</th><th>Qty</th><th>Unit Price</th><th>Line Total</th></tr></thead><tbody>${rows}</tbody></table>
<p><strong>Subtotal:</strong> ₹${escapeHtml(invoice.subtotalAmount)} | <strong>Delivery:</strong> ₹${escapeHtml(invoice.deliveryCharge)} | <strong>Total:</strong> ₹${escapeHtml(invoice.totalAmount)} | <strong>Collective Savings:</strong> ₹${escapeHtml(invoice.totalSavings)}</p>
</body></html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${escapeHtml(invoice.invoiceNo)}.html"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(html);
  }

  res.json({ success: true, message: 'Invoice fetched', data: invoice });
}

export async function completeOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Order not found' });
  }
  const order = await Order.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  if (req.user.role !== 'admin' && !order.shopkeeperId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'Only the buyer can mark this order as completed' });
  }
  if (!['delivered', 'ready_for_pickup', 'picked_up'].includes(order.status)) {
    return res.status(409).json({ success: false, message: `Order must be delivered before completion (current: ${order.status})` });
  }

  order.status = 'completed';
  order.statusHistory.push({
    status: 'completed',
    note: String(req.body.feedback || 'Confirmed by buyer').trim(),
    updatedBy: req.user._id,
  });
  await order.save();

  if (order.supplierUserId) {
    await createNotification({
      userId: order.supplierUserId,
      type: 'order_delivered',
      title: `Order completed: ${order.orderNumber}`,
      message: `${req.user.name} marked order ${order.orderNumber} as completed.`,
      metadata: { entityType: 'order', entityId: order._id.toString(), link: '/dashboard/supplier/orders' },
      isDemo: order.isDemo,
    });
  }

  res.json({ success: true, message: 'Order marked as completed', data: { ...order.toObject(), id: order._id.toString() } });
  emitToUsers([order.shopkeeperId, order.supplierUserId], 'order.status.updated', {
    id: order._id.toString(),
    orderNumber: order.orderNumber,
    status: order.status,
  });
}
