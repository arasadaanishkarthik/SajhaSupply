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

export async function listDeliveries(req, res) {
  if ((req.user.role === 'supplier' || req.user.role === 'delivery') && !isPartnerVerified(req.user)) {
    return res.status(403).json({
      success: false,
      code: 'ACCOUNT_NOT_VERIFIED',
      message: 'Your partner account is awaiting admin verification.',
    });
  }
  const { status } = req.query;
  const query = { ...demoFilterForUser(req.user) };

  if (req.user.role === 'delivery') {
    query.$or = [
      { deliveryPartnerId: req.user._id },
      { status: 'pending_assignment' },
    ];
  } else if (req.user.role === 'supplier') {
    query.supplierUserId = req.user._id;
  } else if (req.user.role === 'shopkeeper') {
    const shopOrders = await Order.find({ shopkeeperId: req.user._id }).select('_id').lean();
    const orderIds = shopOrders.map((o) => o._id);
    query.$or = [{ shopkeeperId: req.user._id }, { orderIds: { $in: orderIds } }];
  }

  if (status && status !== 'all') query.status = status;

  const deliveries = await Delivery.find(query).sort({ createdAt: -1 }).lean();
  res.json({ success: true, message: 'Deliveries fetched', data: deliveries.map((d) => ({ ...d, id: d._id.toString() })) });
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

  if (req.user.role !== 'admin' && delivery.supplierUserId && !delivery.supplierUserId.equals(req.user._id)) {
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
      { _id: { $in: orderIds }, status: { $in: ['accepted', 'processing', 'pending'] } },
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
