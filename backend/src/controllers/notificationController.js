import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import Dispute from '../models/Dispute.js';
import { demoFilterForUser } from '../utils/demoConfig.js';

export async function listNotifications(req, res) {
  const items = await Notification.find({ userId: req.user._id, ...demoFilterForUser(req.user) })
    .sort({ createdAt: -1 })
    .limit(60)
    .lean();
  const unreadCount = items.filter((n) => !n.isRead).length;
  res.json({
    success: true,
    message: 'Notifications fetched',
    data: { items: items.map((n) => ({ ...n, id: n._id.toString() })), unreadCount },
  });
}

export async function markNotificationRead(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Notification not found' });
  }
  const updated = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true },
  );
  if (!updated) return res.status(404).json({ success: false, message: 'Notification not found' });
  res.json({ success: true, message: 'Marked as read', data: updated });
}

export async function markAllNotificationsRead(req, res) {
  await Notification.updateMany(
    { userId: req.user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  );
  res.json({ success: true, message: 'All notifications marked read', data: null });
}

export async function updateNotificationPreferences(req, res) {
  const allowed = ['inApp', 'email', 'push', 'orderUpdates', 'groupUpdates', 'stockAlerts'];
  const current = req.user.notificationPreferences?.toObject?.() || req.user.notificationPreferences || {};
  for (const key of allowed) {
    if (typeof req.body[key] === 'boolean') current[key] = req.body[key];
  }
  req.user.notificationPreferences = current;
  await req.user.save();
  res.json({ success: true, message: 'Notification preferences saved', data: req.user.notificationPreferences });
}

export async function listMyDisputes(req, res) {
  const query = req.user.role === 'admin'
    ? { ...demoFilterForUser(req.user) }
    : { userId: req.user._id, ...demoFilterForUser(req.user) };
  const items = await Dispute.find(query).sort({ createdAt: -1 }).lean();
  res.json({ success: true, message: 'Disputes fetched', data: items.map((d) => ({ ...d, id: d._id.toString() })) });
}

export async function createDispute(req, res) {
  const { subject, description, orderId = null, groupOrderId = null } = req.body;
  const dispute = await Dispute.create({
    userId: req.user._id,
    userName: req.user.name,
    userRole: req.user.role,
    orderId: mongoose.isValidObjectId(orderId) ? orderId : null,
    groupOrderId: mongoose.isValidObjectId(groupOrderId) ? groupOrderId : null,
    subject,
    description,
    isDemo: Boolean(req.user.isDemo),
  });
  res.status(201).json({ success: true, message: 'Dispute submitted', data: { ...dispute.toObject(), id: dispute._id.toString() } });
}
