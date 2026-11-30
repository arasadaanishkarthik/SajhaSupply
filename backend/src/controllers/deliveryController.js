import mongoose from 'mongoose';
import Delivery from '../models/Delivery.js';
import Order from '../models/Order.js';
import GroupOrder from '../models/GroupOrder.js';
import User from '../models/User.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { storageService } from '../services/storageService.js';
import { createNotification, notifyMany } from '../services/notificationService.js';
import { isPartnerVerified } from '../utils/userStatus.js';
import { assertValidUploadedBuffer } from '../middleware/upload.js';
import { CANONICAL_ROLES, normalizeRole } from '../config/permissions.js';

function generateVerificationCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function listDeliveries(req, res) {
  const canonicalRole = normalizeRole(req.user.role);
  if ((canonicalRole === CANONICAL_ROLES.PRODUCER || canonicalRole === CANONICAL_ROLES.DELIVERY) && !isPartnerVerified(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_NOT_VERIFIED',
      message: 'Your partner account is awaiting admin verification.',
    });
  }
  const { status, history } = req.query;
  const query = { ...demoFilterForUser(req.user) };

  if (canonicalRole === CANONICAL_ROLES.DELIVERY) {
    query.$or = [
      { deliveryPartnerId: req.user._id },
      { status: 'pending_assignment' },
    ];
  } else if (canonicalRole === CANONICAL_ROLES.PRODUCER) {
    query.supplierUserId = req.user._id;
  } else if (canonicalRole === CANONICAL_ROLES.BUYER) {
    const shopOrders = await Order.find({ shopkeeperId: req.user._id }).select('_id').lean();
    const orderIds = shopOrders.map((o) => o._id);
    query.$or = [{ shopkeeperId: req.user._id }, { orderIds: { $in: orderIds } }];
  }

  if (history === 'true') {
    query.status = { $in: ['delivered', 'cancelled', 'declined'] };
  } else if (status && status !== 'all') {
    query.status = status;
  }

  const deliveries = await Delivery.find(query).sort({ createdAt: -1 }).lean();
  res.json({ success: true, message: 'Deliveries fetched', data: deliveries.map((d) => ({ ...d, id: d._id.toString() })) });
}

export async function getDeliveryStats(req, res) {
  const query = {
    ...demoFilterForUser(req.user),
    deliveryPartnerId: req.user._id,
  };
  const [delivered, active] = await Promise.all([
    Delivery.countDocuments({ ...query, status: 'delivered' }),
    Delivery.countDocuments({
      ...query,
      status: { $in: ['assigned', 'accepted', 'picked_up', 'in_transit'] },
    }),
  ]);

  res.json({
    success: true,
    message: 'Delivery statistics fetched',
    data: { delivered, active },
  });
}

export async function listDeliveryPartners(req, res) {
  const partners = await User.find({
    role: 'delivery',
    isSuspended: false,
    verificationStatus: 'verified',
    ...demoFilterForUser(req.user),
  })
    .select('name email phone village vehicleType vehicleNumber rating completedDeliveries')
    .lean();

  res.json({
    success: true,
    message: 'Delivery partners fetched',
    data: partners.map((p) => ({ ...p, id: p._id.toString() })),
  });
}

export async function assignDelivery(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Delivery task not found' });
  }
  const delivery = await Delivery.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!delivery) return res.status(404).json({ success: false, message: 'Delivery task not found' });

  const isStaff = [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN].includes(normalizeRole(req.user.role));
  if (!isStaff && delivery.supplierUserId && !delivery.supplierUserId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'You can only assign delivery partners to your own dispatches' });
  }
  if (!['pending_assignment', 'assigned'].includes(delivery.status)) {
    return res.status(409).json({ success: false, message: `Cannot reassign delivery in ${delivery.status} status` });
  }

  const partnerId = req.body.deliveryPartnerId;
  const partner = await User.findOne({
    _id: partnerId,
    role: 'delivery',
    verificationStatus: 'verified',
    isSuspended: false,
    ...demoFilterForUser(req.user),
  });
  if (!partner) {
    return res.status(404).json({ success: false, message: 'Verified delivery partner not found' });
  }

  delivery.deliveryPartnerId = partner._id;
  delivery.partnerName = partner.name;
  delivery.vehicle = [partner.vehicleType, partner.vehicleNumber].filter(Boolean).join(' – ');
  delivery.status = 'assigned';
  delivery.assignedAt = new Date();
  if (!delivery.verificationCode) delivery.verificationCode = generateVerificationCode();
  delivery.timeline.push({ status: 'assigned', label: 'Delivery Partner Assigned', note: `Assigned to ${partner.name}` });
  await delivery.save();

  await createNotification({
    userId: partner._id,
    type: 'delivery_assigned',
    title: `New delivery assignment: ${delivery.taskCode}`,
    message: `Pickup ${delivery.productSummary} (${delivery.totalUnits} units) from ${delivery.pickupLocation} to ${delivery.dropLocation}.`,
    metadata: { entityType: 'delivery', entityId: delivery._id.toString(), link: '/dashboard/delivery/assigned' },
    isDemo: delivery.isDemo,
  });

  res.json({ success: true, message: 'Delivery partner assigned', data: { ...delivery.toObject(), id: delivery._id.toString() } });
}

export async function respondAssignment(req, res) {
  const { action } = req.body;
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Delivery task not found' });
  }
  const delivery = await Delivery.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!delivery) return res.status(404).json({ success: false, message: 'Delivery task not found' });

  const canClaimOpen = action === 'accept' && delivery.status === 'pending_assignment' && !delivery.deliveryPartnerId;
  const isAssignedPartner = delivery.deliveryPartnerId?.equals(req.user._id);
  if (!canClaimOpen && !isAssignedPartner) {
    return res.status(403).json({ success: false, message: 'This delivery is not assigned to you' });
  }

  if (action === 'accept') {
    delivery.deliveryPartnerId = req.user._id;
    delivery.partnerName = req.user.name;
    delivery.vehicle = [req.user.vehicleType, req.user.vehicleNumber].filter(Boolean).join(' – ');
    delivery.status = 'accepted';
    delivery.assignedAt = delivery.assignedAt || new Date();
    delivery.timeline.push({ status: 'accepted', label: 'Assignment Accepted', note: `Accepted by ${req.user.name}` });
  } else {
    delivery.deliveryPartnerId = null;
    delivery.partnerName = '';
    delivery.vehicle = '';
    delivery.status = 'pending_assignment';
    delivery.timeline.push({ status: 'declined', label: 'Partner Declined', note: `Declined by ${req.user.name}` });
  }

  await delivery.save();
  res.json({ success: true, message: `Delivery assignment ${action}ed`, data: { ...delivery.toObject(), id: delivery._id.toString() } });
}

export async function updateDeliveryStatus(req, res) {
  const { status, recipientName = '', recipientPhone = '', notes = '' } = req.body;
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Delivery task not found' });
  }
  const delivery = await Delivery.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!delivery) return res.status(404).json({ success: false, message: 'Delivery task not found' });

  if (req.user.role !== 'admin' && !delivery.deliveryPartnerId?.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'Only the assigned delivery partner can update this delivery' });
  }

  const transitions = {
    assigned: ['accepted', 'picked_up'],
    accepted: ['picked_up'],
    picked_up: ['in_transit'],
    in_transit: ['delivered'],
  };
  if (!transitions[delivery.status]?.includes(status)) {
    return res.status(409).json({ success: false, message: `Cannot transition delivery from ${delivery.status} to ${status}` });
  }

  if (status === 'picked_up') {
    delivery.pickedUpAt = new Date();
    delivery.timeline.push({ status: 'picked_up', label: 'Picked Up from Supplier', note: notes || 'Order loaded for dispatch' });
    const orderIds = delivery.orderIds?.length ? delivery.orderIds : [delivery.orderId].filter(Boolean);
    await Order.updateMany(
      { _id: { $in: orderIds }, status: { $in: ['accepted', 'confirmed', 'preparing', 'ready_for_pickup', 'processing', 'pending'] } },
      { $set: { status: 'dispatched' }, $push: { statusHistory: { status: 'dispatched', note: 'Picked up by delivery partner', updatedBy: req.user._id } } },
    );
    if (delivery.groupOrderId) {
      await GroupOrder.updateOne({ _id: delivery.groupOrderId }, { $set: { status: 'dispatched' } });
    }
    const orders = await Order.find({ _id: { $in: orderIds } }).select('shopkeeperId').lean();
    await notifyMany(orders.map((o) => o.shopkeeperId), {
      type: 'order_dispatched',
      title: `Order dispatched: ${delivery.taskCode}`,
      message: `${delivery.productSummary} has been picked up by ${delivery.partnerName || req.user.name}.`,
      metadata: { entityType: 'delivery', entityId: delivery._id.toString(), link: '/dashboard/shopkeeper/tracking' },
      isDemo: delivery.isDemo,
    });
  } else if (status === 'in_transit') {
    delivery.timeline.push({ status: 'in_transit', label: 'In Transit to Hub', note: notes || `En route to ${delivery.dropLocation}` });
  } else if (status === 'delivered') {
    const hasPhoto = Boolean(delivery.proofOfDelivery?.photoUrl);
    if (!hasPhoto && !recipientName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Provide a recipient confirmation name or upload a proof-of-delivery photo first',
      });
    }
    delivery.deliveredAt = new Date();
    delivery.proofOfDelivery = {
      photoUrl: delivery.proofOfDelivery?.photoUrl || '',
      recipientName: recipientName.trim() || delivery.proofOfDelivery?.recipientName || 'Hub Recipient',
      recipientPhone: recipientPhone.trim() || delivery.proofOfDelivery?.recipientPhone || '',
      notes: notes.trim(),
      confirmedAt: new Date(),
    };
    delivery.timeline.push({ status: 'delivered', label: 'Delivered & Confirmed', note: `Received by ${delivery.proofOfDelivery.recipientName}` });

    const orderIds = delivery.orderIds?.length ? delivery.orderIds : [delivery.orderId].filter(Boolean);
    await Order.updateMany(
      { _id: { $in: orderIds } },
      { $set: { status: 'delivered' }, $push: { statusHistory: { status: 'delivered', note: 'Delivery confirmed', updatedBy: req.user._id } } },
    );
    if (delivery.groupOrderId) {
      await GroupOrder.updateOne({ _id: delivery.groupOrderId }, { $set: { status: 'delivered' } });
    }
    if (delivery.deliveryPartnerId) {
      await User.updateOne({ _id: delivery.deliveryPartnerId }, { $inc: { completedDeliveries: 1 } });
    }
    const orders = await Order.find({ _id: { $in: orderIds } }).select('shopkeeperId supplierUserId').lean();
    await notifyMany(
      [...orders.map((o) => o.shopkeeperId), ...orders.map((o) => o.supplierUserId)],
      {
        type: 'order_delivered',
        title: `Delivered: ${delivery.taskCode}`,
        message: `${delivery.productSummary} delivered to ${delivery.dropLocation} (Confirmed by ${delivery.proofOfDelivery.recipientName}).`,
        metadata: { entityType: 'delivery', entityId: delivery._id.toString(), link: '/dashboard/shopkeeper/tracking' },
        isDemo: delivery.isDemo,
      },
    );
  } else if (status === 'accepted') {
    delivery.timeline.push({ status: 'accepted', label: 'Assignment Accepted' });
  }

  delivery.status = status;
  await delivery.save();

  res.json({ success: true, message: `Delivery updated to ${status}`, data: { ...delivery.toObject(), id: delivery._id.toString() } });
}

export async function uploadDeliveryProof(req, res) {
  if (!req.file) return res.status(400).json({ success: false, message: 'No proof image uploaded' });
  assertValidUploadedBuffer(req.file);
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Delivery task not found' });
  }
  const delivery = await Delivery.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!delivery) return res.status(404).json({ success: false, message: 'Delivery task not found' });

  if (req.user.role !== 'admin' && !delivery.deliveryPartnerId?.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'Only the assigned delivery partner can upload proof' });
  }

  const saved = await storageService.saveUploadedFile(req.file, 'pod');
  if (delivery.proofOfDelivery?.photoUrl?.startsWith('/uploads/')) {
    await storageService.deleteByUrl(delivery.proofOfDelivery.photoUrl);
  }
  delivery.proofOfDelivery = {
    ...(delivery.proofOfDelivery?.toObject?.() || delivery.proofOfDelivery || {}),
    photoUrl: saved.url,
  };
  await delivery.save();

  res.status(201).json({ success: true, message: 'Proof of delivery uploaded', data: { ...saved, delivery } });
}

export async function createDeliveryForOrder(req, res) {
  const { orderId, pickupLocation = '', pickupAddress = '', dropLocation = '', dropAddress = '' } = req.body;
  if (!mongoose.isValidObjectId(orderId)) {
    return res.status(404).json({ success: false, message: 'Order not found' });
  }
  const order = await Order.findOne({ _id: orderId, ...demoFilterForUser(req.user) });
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  const existing = await Delivery.findOne({ $or: [{ orderId: order._id }, { orderIds: order._id }] });
  if (existing) {
    return res.status(409).json({ success: false, message: 'Delivery task already exists for this order', data: { ...existing.toObject(), id: existing._id.toString() } });
  }

  const totalUnits = (order.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0) || 1;
  const productSummary = (order.items || []).map((i) => i.productName).filter(Boolean).join(', ') || order.orderNumber;
  const taskCode = `DEL-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
  const verificationCode = generateVerificationCode();

  const delivery = await Delivery.create({
    taskCode,
    orderId: order._id,
    orderIds: [order._id],
    deliveryMode: order.deliveryMode || 'individual',
    supplierUserId: order.supplierUserId || null,
    shopkeeperId: order.shopkeeperId,
    productSummary,
    totalUnits,
    pickupLocation: pickupLocation || order.supplierName || 'Producer Location',
    pickupAddress,
    dropLocation: dropLocation || order.village || 'Buyer Location',
    dropAddress: dropAddress || order.deliveryAddress || '',
    village: order.village || '',
    status: 'pending_assignment',
    verificationCode,
    timeline: [{ status: 'pending_assignment', label: 'Ready for Delivery', note: `Created for ${order.orderNumber}` }],
    isDemo: order.isDemo,
  });

  order.deliveryId = delivery._id;
  await order.save();

  res.status(201).json({
    success: true,
    message: 'Delivery task created',
    data: { ...delivery.toObject(), id: delivery._id.toString() },
  });
}

export async function verifyDeliveryCode(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Delivery task not found' });
  }
  const delivery = await Delivery.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!delivery) return res.status(404).json({ success: false, message: 'Delivery task not found' });

  const isStaff = [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN].includes(normalizeRole(req.user.role));
  if (!isStaff && !delivery.deliveryPartnerId?.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'Only the assigned delivery partner can verify delivery' });
  }
  if (!['picked_up', 'in_transit'].includes(delivery.status)) {
    return res.status(409).json({ success: false, message: `Delivery must be picked_up or in_transit to verify (current: ${delivery.status})` });
  }

  const submittedCode = String(req.body.verificationCode || '').trim();
  if (!delivery.verificationCode || submittedCode !== delivery.verificationCode) {
    return res.status(400).json({ success: false, message: 'Invalid order verification code' });
  }

  delivery.verifiedByCode = true;
  delivery.status = 'delivered';
  delivery.deliveredAt = new Date();
  delivery.proofOfDelivery = {
    ...(delivery.proofOfDelivery?.toObject?.() || delivery.proofOfDelivery || {}),
    recipientName: String(req.body.recipientName || 'Verified Recipient').trim(),
    notes: String(req.body.notes || 'Verified via order code').trim(),
    confirmedAt: new Date(),
  };
  delivery.timeline.push({ status: 'delivered', label: 'Verified & Delivered', note: 'Order verification code confirmed' });
  await delivery.save();

  const orderIds = delivery.orderIds?.length ? delivery.orderIds : [delivery.orderId].filter(Boolean);
  await Order.updateMany(
    { _id: { $in: orderIds } },
    { $set: { status: 'delivered' }, $push: { statusHistory: { status: 'delivered', note: 'Delivery verified via order code', updatedBy: req.user._id } } },
  );
  if (delivery.deliveryPartnerId) {
    await User.updateOne({ _id: delivery.deliveryPartnerId }, { $inc: { completedDeliveries: 1 } });
  }

  res.json({
    success: true,
    message: 'Delivery verified and marked delivered',
    data: { ...delivery.toObject(), id: delivery._id.toString() },
  });
}
