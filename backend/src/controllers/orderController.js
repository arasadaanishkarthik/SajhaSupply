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
import { isPartnerVerified } from '../utils/userStatus.js';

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
    if (entry.quantity > prod.availableStock) {
      return res.status(409).json({ success: false, message: `Insufficient stock for ${prod.name}` });
    }
    const supKey = (prod.supplierUserId || prod.supplierId || 'default').toString();
    if (!bySupplier.has(supKey)) bySupplier.set(supKey, []);
    bySupplier.get(supKey).push({ product: prod, quantity: entry.quantity });
  }

  // Reserve stock atomically per item with rollback if any fails
  const reserved = [];
  for (const entries of bySupplier.values()) {
    for (const item of entries) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.product._id, availableStock: { $gte: item.quantity } },
        { $inc: { availableStock: -item.quantity } },
        { new: true },
      );
      if (!updated) {
        for (const prev of reserved) {
          await Product.updateOne({ _id: prev.productId }, { $inc: { availableStock: prev.quantity } });
        }
        return res.status(409).json({ success: false, message: `Insufficient stock for ${item.product.name}` });
      }
      reserved.push({ productId: item.product._id, quantity: item.quantity, updatedProduct: updated });
    }
  }

  const createdOrders = [];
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
    const orderNumber = `ORD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const invoiceNo = `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const order = await Order.create({
      orderNumber,
      orderType: 'individual',
      shopkeeperId: req.user._id,
      shopkeeperName: req.user.name,
      shopName: req.user.shopName || '',
      village: req.user.village || 'Rampur',
      district: req.user.district || '',
      state: req.user.state || '',
      deliveryAddress: deliveryAddress || `${req.user.shopName || req.user.name}, ${req.user.village || 'Village Hub'}`,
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
      },
      sellerDetails: {
        name: supplierDoc?.name || firstProd.supplier || 'Supplier',
        company: supplierDoc?.company || firstProd.supplier || '',
        location: supplierDoc?.location || firstProd.location || '',
        phone: supplierDoc?.phone || '',
        email: supplierDoc?.email || '',
      },
      items: orderItems,
      subtotalAmount,
      deliveryCharge,
      totalAmount: order.totalAmount,
      totalSavings,
      isDemo: Boolean(req.user.isDemo),
    });

    const totalUnits = orderItems.reduce((sum, i) => sum + i.quantity, 0);
    const delivery = await Delivery.create({
      taskCode: `DEL-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      orderId: order._id,
      orderIds: [order._id],
      deliveryMode,
      supplierUserId: firstProd.supplierUserId || null,
      shopkeeperId: req.user._id,
      productSummary: orderItems.map((i) => `${i.productName} x${i.quantity}`).join(', '),
      totalUnits,
      pickupLocation: supplierDoc?.location || firstProd.location || 'Supplier Depot',
      pickupAddress: supplierDoc?.location || 'Supplier Warehouse',
      dropLocation: `${req.user.village || 'Village'} (${req.user.shopName || req.user.name})`,
      dropAddress: order.deliveryAddress,
      village: req.user.village || 'Rampur',
      status: 'pending_assignment',
      timeline: [{ status: 'pending_assignment', label: 'Awaiting Supplier Acceptance & Dispatch' }],
      isDemo: Boolean(req.user.isDemo),
    });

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

  for (const resItem of reserved) {
    const p = resItem.updatedProduct;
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
  const { status, orderType } = req.query;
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

  const orders = await Order.find(query).sort({ createdAt: -1 }).lean();
  res.json({ success: true, message: 'Orders fetched', data: orders.map((o) => ({ ...o, id: o._id.toString() })) });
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
    pending: ['accepted', 'rejected', 'partially_fulfilled'],
    accepted: ['processing', 'dispatched', 'partially_fulfilled', 'cancelled'],
    partially_fulfilled: ['processing', 'dispatched'],
    processing: ['dispatched'],
    dispatched: ['delivered'],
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
    for (const item of order.items) {
      const provided = fulfilledQuantities[item.productId.toString()];
      item.fulfilledQuantity = provided !== undefined ? Math.min(item.quantity, Math.max(0, Number(provided))) : item.quantity;
    }
  } else if (['accepted', 'processing', 'dispatched', 'delivered'].includes(status)) {
    for (const item of order.items) {
      if (!item.fulfilledQuantity) item.fulfilledQuantity = item.quantity;
    }
  }

  order.status = status;
  order.statusHistory.push({ status, note: note || `Updated to ${status}`, updatedBy: req.user._id });
  await order.save();

  const typeMap = {
    accepted: 'order_accepted',
    rejected: 'order_rejected',
    processing: 'order_processing',
    dispatched: 'order_dispatched',
    delivered: 'order_delivered',
    cancelled: 'order_cancelled',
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
      .map((i) => `<tr><td>${i.productName} (${i.productVariant || i.unit})</td><td>${i.quantity}</td><td>₹${i.unitPrice}</td><td>₹${i.lineTotal}</td></tr>`)
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${invoice.invoiceNo}</title>
<style>body{font-family:Arial,sans-serif;padding:32px;color:#17251F}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ddd;padding:10px;text-align:left}th{background:#E8F2EA}</style></head>
<body><h1>SajhaSupply Tax & Procurement Invoice</h1><p><strong>Invoice No:</strong> ${invoice.invoiceNo} · <strong>Type:</strong> ${invoice.orderType}${invoice.isDemo ? ' (DEMO)' : ''}</p>
<p><strong>Buyer:</strong> ${invoice.buyerDetails?.name || ''} (${invoice.buyerDetails?.shopName || ''}, ${invoice.buyerDetails?.village || ''})</p>
<p><strong>Seller:</strong> ${invoice.sellerDetails?.company || invoice.sellerDetails?.name || ''}</p>
<table><thead><tr><th>Item</th><th>Qty</th><th>Unit Price</th><th>Line Total</th></tr></thead><tbody>${rows}</tbody></table>
<p><strong>Subtotal:</strong> ₹${invoice.subtotalAmount} | <strong>Delivery:</strong> ₹${invoice.deliveryCharge} | <strong>Total:</strong> ₹${invoice.totalAmount} | <strong>Collective Savings:</strong> ₹${invoice.totalSavings}</p>
</body></html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNo}.html"`);
    return res.send(html);
  }

  res.json({ success: true, message: 'Invoice fetched', data: invoice });
}
