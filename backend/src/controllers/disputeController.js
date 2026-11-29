import mongoose from 'mongoose';
import Dispute from '../models/Dispute.js';
import Order from '../models/Order.js';
import GroupOrder from '../models/GroupOrder.js';
import User from '../models/User.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { createNotification } from '../services/notificationService.js';
import { recordAudit } from '../services/auditService.js';

export async function listDisputes(req, res) {
  const { status } = req.query;
  const query = req.user.role === 'admin'
    ? { ...demoFilterForUser(req.user) }
    : { userId: req.user._id, ...demoFilterForUser(req.user) };
  if (status && status !== 'all') query.status = status;

  const items = await Dispute.find(query).sort({ createdAt: -1 }).lean();
  res.json({
    success: true,
    message: 'Disputes fetched',
    data: items.map((d) => ({ ...d, id: d._id.toString() })),
  });
}

export async function getDispute(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Dispute not found' });
  }
  const dispute = await Dispute.findById(req.params.id).lean();
  if (!dispute || Boolean(dispute.isDemo) !== Boolean(req.user.isDemo)) {
    return res.status(404).json({ success: false, message: 'Dispute not found' });
  }
  if (req.user.role !== 'admin' && dispute.userId?.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: 'Access forbidden' });
  }
  return res.json({ success: true, message: 'Dispute fetched', data: { ...dispute, id: dispute._id.toString() } });
}

export async function createDispute(req, res) {
  const { subject, description, orderId = null, groupOrderId = null } = req.body;

  let validatedOrderId = null;
  if (orderId) {
    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({ success: false, message: 'Invalid order identifier' });
    }
    const order = await Order.findById(orderId).lean();
    if (!order || Boolean(order.isDemo) !== Boolean(req.user.isDemo)) {
      return res.status(404).json({ success: false, message: 'Referenced order not found' });
    }
    const isParty =
      req.user.role === 'admin' ||
      order.shopkeeperId?.toString() === req.user._id.toString() ||
      order.supplierUserId?.toString() === req.user._id.toString();
    if (!isParty) {
      return res.status(403).json({ success: false, message: 'You cannot open a dispute on another user order' });
    }
    validatedOrderId = order._id;
  }

  let validatedGroupOrderId = null;
  if (groupOrderId) {
    if (!mongoose.isValidObjectId(groupOrderId)) {
      return res.status(400).json({ success: false, message: 'Invalid group order identifier' });
    }
    const group = await GroupOrder.findById(groupOrderId).lean();
    if (!group || Boolean(group.isDemo) !== Boolean(req.user.isDemo)) {
      return res.status(404).json({ success: false, message: 'Referenced group order not found' });
    }
    validatedGroupOrderId = group._id;
  }

  const dispute = await Dispute.create({
    userId: req.user._id,
    userName: req.user.name,
    userRole: req.user.role,
    orderId: validatedOrderId,
    groupOrderId: validatedGroupOrderId,
    subject,
    description,
    isDemo: Boolean(req.user.isDemo),
  });

  const admins = await User.find({
    role: 'admin',
    isSuspended: false,
    isDemo: Boolean(req.user.isDemo),
  }).select('_id').lean();

  await Promise.all(
    admins.map((admin) =>
      createNotification({
        userId: admin._id,
        type: 'dispute_created',
        title: `New dispute: ${subject}`,
        message: `${req.user.name} (${req.user.role}) submitted a dispute: ${description.slice(0, 120)}`,
        metadata: { entityType: 'dispute', entityId: dispute._id.toString(), link: '/dashboard/admin/orders' },
        isDemo: Boolean(req.user.isDemo),
      })),
  );

  await recordAudit({
    actor: req.user,
    action: 'DISPUTE_CREATED',
    targetType: 'dispute',
    targetId: dispute._id,
    details: { subject, orderId: validatedOrderId?.toString() || null },
  });

  return res.status(201).json({
    success: true,
    message: 'Dispute submitted',
    data: { ...dispute.toObject(), id: dispute._id.toString() },
  });
}
