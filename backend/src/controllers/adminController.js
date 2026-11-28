import mongoose from 'mongoose';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import GroupOrder from '../models/GroupOrder.js';
import Dispute from '../models/Dispute.js';
import PlatformSettings from '../models/PlatformSettings.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { publicUser } from './authController.js';
import { toLegacyProduct } from './productController.js';

export async function getAdminOverview(req, res) {
  const filter = demoFilterForUser(req.user);

  const [
    totalUsers,
    totalShopkeepers,
    totalSuppliers,
    totalDeliveryPartners,
    totalProducts,
    totalCollectiveOrders,
    orders,
    villagesAgg,
    openDisputes,
  ] = await Promise.all([
    User.countDocuments(filter),
    User.countDocuments({ ...filter, role: 'shopkeeper' }),
    User.countDocuments({ ...filter, role: 'supplier' }),
    User.countDocuments({ ...filter, role: 'delivery' }),
    Product.countDocuments({ ...filter, moderationStatus: { $ne: 'removed' } }),
    GroupOrder.countDocuments(filter),
    Order.find(filter).sort({ createdAt: -1 }).lean(),
    Order.aggregate([
      { $match: filter },
      {
        $group: {
          _id: { $ifNull: ['$village', 'Hub'] },
          totalOrders: { $sum: 1 },
          totalSavings: { $sum: '$totalSavings' },
          totalValue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { totalValue: -1 } },
      { $limit: 10 },
    ]),
    Dispute.countDocuments({ ...filter, status: { $in: ['open', 'in_review'] } }),
  ]);

  const completedOrders = orders.filter((o) => o.status === 'delivered').length;
  const totalProcurementValue = orders
    .filter((o) => !['rejected', 'cancelled'].includes(o.status))
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const totalSavingsGenerated = orders
    .filter((o) => !['rejected', 'cancelled'].includes(o.status))
    .reduce((sum, o) => sum + (o.totalSavings || 0), 0);

  res.json({
    success: true,
    message: 'Admin overview fetched',
    data: {
      isDemoScope: Boolean(req.user.isDemo),
      stats: {
        totalUsers,
        totalShopkeepers,
        totalSuppliers,
        totalDeliveryPartners,
        totalProducts,
        totalVillages: villagesAgg.length,
        totalCollectiveOrders,
        completedOrders,
        totalProcurementValue,
        totalSavingsGenerated,
        openDisputes,
      },
      villages: villagesAgg.map((v) => ({
        name: v._id || 'Hub',
        totalOrders: v.totalOrders,
        totalSavings: v.totalSavings,
        totalValue: v.totalValue,
      })),
      recentOrders: orders.slice(0, 10).map((o) => ({ ...o, id: o._id.toString() })),
    },
  });
}

export async function listUsers(req, res) {
  const { role, search } = req.query;
  const query = { ...demoFilterForUser(req.user) };
  if (role && role !== 'all') query.role = role;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: regex }, { email: regex }, { village: regex }, { company: regex }];
  }
  const users = await User.find(query).sort({ createdAt: -1 }).lean();
  res.json({ success: true, message: 'Users fetched', data: users.map(publicUser) });
}

export async function verifyPartnerUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  const target = await User.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!target) return res.status(404).json({ success: false, message: 'User not found' });

  target.verificationStatus = req.body.verificationStatus;
  if (!target.isSuspended) {
    target.accountStatus = target.verificationStatus === 'verified'
      ? 'active'
      : target.verificationStatus === 'rejected'
      ? 'rejected'
      : 'pending';
  }
  await target.save();
  res.json({ success: true, message: `User verification set to ${target.verificationStatus}`, data: publicUser(target) });
}

export async function suspendUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  const target = await User.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!target) return res.status(404).json({ success: false, message: 'User not found' });
  if (target._id.equals(req.user._id)) {
    return res.status(400).json({ success: false, message: 'Cannot suspend your own admin account' });
  }

  target.isSuspended = Boolean(req.body.isSuspended);
  target.accountStatus = target.isSuspended
    ? 'suspended'
    : (target.verificationStatus === 'verified' ? 'active' : target.verificationStatus === 'rejected' ? 'rejected' : 'pending');
  target.suspensionReason = req.body.reason || (target.isSuspended ? 'Suspended by administrator' : '');
  if (target.isSuspended) target.tokenVersion = (target.tokenVersion ?? 0) + 1;
  await target.save();

  res.json({ success: true, message: target.isSuspended ? 'Account suspended' : 'Account reactivated', data: publicUser(target) });
}

export async function listAdminProducts(req, res) {
  const products = await Product.find(demoFilterForUser(req.user)).sort({ createdAt: -1 }).lean();
  res.json({ success: true, message: 'Products fetched', data: products.map(toLegacyProduct) });
}

export async function moderateProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
  const product = await Product.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  product.moderationStatus = req.body.moderationStatus;
  if (req.body.moderationStatus === 'removed') product.isAvailable = false;
  await product.save();
  res.json({ success: true, message: 'Product moderation updated', data: toLegacyProduct(product) });
}

export async function listAdminOrders(req, res) {
  const orders = await Order.find(demoFilterForUser(req.user)).sort({ createdAt: -1 }).lean();
  res.json({ success: true, message: 'Orders fetched', data: orders.map((o) => ({ ...o, id: o._id.toString() })) });
}

export async function listAdminGroupOrders(req, res) {
  const groups = await GroupOrder.find(demoFilterForUser(req.user)).sort({ createdAt: -1 }).lean();
  res.json({ success: true, message: 'Group orders fetched', data: groups.map((g) => ({ ...g, id: g._id.toString() })) });
}

export async function listDisputes(req, res) {
  const disputes = await Dispute.find(demoFilterForUser(req.user)).sort({ createdAt: -1 }).lean();
  res.json({ success: true, message: 'Disputes fetched', data: disputes.map((d) => ({ ...d, id: d._id.toString() })) });
}

export async function resolveDispute(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Dispute not found' });
  }
  const dispute = await Dispute.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!dispute) return res.status(404).json({ success: false, message: 'Dispute not found' });

  dispute.status = req.body.status;
  dispute.resolutionNote = req.body.resolutionNote || '';
  dispute.resolvedBy = req.user._id;
  dispute.resolvedAt = new Date();
  await dispute.save();

  res.json({ success: true, message: 'Dispute updated', data: { ...dispute.toObject(), id: dispute._id.toString() } });
}

export async function getSettings(req, res) {
  let settings = await PlatformSettings.findOne({ key: 'global' }).lean();
  if (!settings) {
    settings = { minBulkThreshold: 500, platformFeePercent: 1.5, autoAssignDelivery: true, emailAlerts: true, smsAlertsToVillages: true };
  }
  res.json({ success: true, message: 'Settings fetched', data: settings });
}

export async function updateSettings(req, res) {
  const allowed = ['minBulkThreshold', 'platformFeePercent', 'autoAssignDelivery', 'emailAlerts', 'smsAlertsToVillages'];
  const update = { updatedBy: req.user._id };
  for (const key of allowed) {
    if (req.body[key] !== undefined) update[key] = req.body[key];
  }
  const settings = await PlatformSettings.findOneAndUpdate(
    { key: 'global' },
    { $set: update },
    { upsert: true, new: true },
  );
  res.json({ success: true, message: 'Platform settings updated', data: settings });
}
