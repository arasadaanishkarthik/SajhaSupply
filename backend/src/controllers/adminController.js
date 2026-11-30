import mongoose from 'mongoose';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import GroupOrder from '../models/GroupOrder.js';
import Delivery from '../models/Delivery.js';
import Dispute from '../models/Dispute.js';
import AuditLog from '../models/AuditLog.js';
import VillageHub from '../models/VillageHub.js';
import PlatformSettings from '../models/PlatformSettings.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { publicUser } from './authController.js';
import { toLegacyProduct } from './productController.js';
import { createNotification } from '../services/notificationService.js';
import { recordAudit } from '../services/auditService.js';
import { CANONICAL_ROLES, isValidRole, normalizeRole } from '../config/permissions.js';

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
    suppliers,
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
    User.find({ ...filter, role: 'supplier' })
      .select('name email company village district state location supplierDescription rating verificationStatus isDemo')
      .sort({ createdAt: -1 })
      .limit(12)
      .lean(),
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
        totalOrders: orders.length,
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
      suppliers: suppliers.map(publicUser),
    },
  });
}

export async function getAdminReports(req, res) {
  const filter = { ...demoFilterForUser(req.user) };
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
  }

  const [orders, products, deliveries] = await Promise.all([
    Order.find(filter).lean(),
    Product.find({ ...demoFilterForUser(req.user), moderationStatus: { $ne: 'removed' } }).lean(),
    Delivery.find(filter).lean(),
  ]);

  const monthMap = new Map();
  const statusCounts = {};
  const villageMap = new Map();
  const supplierRevenue = new Map();

  for (const order of orders) {
    statusCounts[order.status] = (statusCounts[order.status] || 0) + 1;
    const dt = new Date(order.createdAt || Date.now());
    const monthKey = dt.toLocaleString('en-US', { month: 'short', year: '2-digit' });
    const prevMonth = monthMap.get(monthKey) || { month: monthKey, value: 0, savings: 0, orders: 0 };
    if (!['rejected', 'cancelled'].includes(order.status)) {
      prevMonth.value += order.totalAmount || 0;
      prevMonth.savings += order.totalSavings || 0;
    }
    prevMonth.orders += 1;
    monthMap.set(monthKey, prevMonth);

    const vKey = order.village || 'Hub';
    const prevV = villageMap.get(vKey) || { name: vKey, totalOrders: 0, totalSavings: 0, totalValue: 0 };
    prevV.totalOrders += 1;
    prevV.totalSavings += order.totalSavings || 0;
    if (!['rejected', 'cancelled'].includes(order.status)) {
      prevV.totalValue += order.totalAmount || 0;
    }
    villageMap.set(vKey, prevV);

    if (order.supplierName && !['rejected', 'cancelled'].includes(order.status)) {
      const prevSup = supplierRevenue.get(order.supplierName) || { name: order.supplierName, revenue: 0, orders: 0 };
      prevSup.revenue += order.subtotalAmount || 0;
      prevSup.orders += 1;
      supplierRevenue.set(order.supplierName, prevSup);
    }
  }

  const categoryMap = new Map();
  for (const p of products) {
    const cat = p.category || 'Other';
    const prev = categoryMap.get(cat) || { category: cat, count: 0, stock: 0 };
    prev.count += 1;
    prev.stock += p.availableStock || 0;
    categoryMap.set(cat, prev);
  }

  const deliveredCount = deliveries.filter((d) => d.status === 'delivered').length;

  res.json({
    success: true,
    message: 'Admin analytics & reports fetched',
    data: {
      monthlyActivity: [...monthMap.values()],
      statusBreakdown: statusCounts,
      villageMetrics: [...villageMap.values()].sort((a, b) => b.totalValue - a.totalValue),
      categoryBreakdown: [...categoryMap.values()],
      supplierPerformance: [...supplierRevenue.values()].sort((a, b) => b.revenue - a.revenue),
      deliveryStats: {
        total: deliveries.length,
        delivered: deliveredCount,
        completionRate: deliveries.length ? Math.round((deliveredCount / deliveries.length) * 100) : 0,
      },
    },
  });
}

export async function listUsers(req, res) {
  const { role, search, page, limit } = req.query;
  const query = { ...demoFilterForUser(req.user) };
  if (role && role !== 'all') query.role = role;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: regex }, { email: regex }, { username: regex }, { village: regex }, { company: regex }];
  }

  const hasPaging = page !== undefined || limit !== undefined;
  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = hasPaging ? Math.min(100, Math.max(1, Number(limit) || 20)) : 200;
  const skip = hasPaging ? (parsedPage - 1) * parsedLimit : 0;

  const [users, total] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).skip(skip).limit(parsedLimit).lean(),
    User.countDocuments(query),
  ]);

  res.json({
    success: true,
    message: 'Users fetched',
    data: users.map(publicUser),
    meta: { page: parsedPage, limit: parsedLimit, total, totalPages: Math.max(1, Math.ceil(total / parsedLimit)) },
  });
}

export async function verifyPartnerUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  const target = await User.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!target) return res.status(404).json({ success: false, message: 'User not found' });
  const targetCanonicalRole = normalizeRole(target.role);
  if (![CANONICAL_ROLES.PRODUCER, CANONICAL_ROLES.DELIVERY].includes(targetCanonicalRole)) {
    return res.status(400).json({ success: false, message: 'Only producer/supplier and delivery partner accounts undergo partner KYC verification' });
  }

  target.verificationStatus = req.body.verificationStatus;
  if (req.body.verificationNote !== undefined) {
    target.verificationNote = String(req.body.verificationNote).trim();
  }
  if (!target.isSuspended) {
    target.accountStatus = target.verificationStatus === 'verified'
      ? 'active'
      : target.verificationStatus === 'rejected'
      ? 'rejected'
      : 'pending';
  }
  await target.save();

  await createNotification({
    userId: target._id,
    type: 'verification_update',
    title:
      target.verificationStatus === 'verified'
        ? 'Partner account approved!'
        : `Account verification status: ${target.verificationStatus}`,
    message:
      target.verificationStatus === 'verified'
        ? 'Your SajhaSupply partner account has been verified by an administrator.'
        : target.verificationNote || 'Your partner account verification status was updated by an administrator.',
    metadata: {
      entityType: 'user',
      entityId: target._id.toString(),
      link: target.role === 'supplier' ? '/dashboard/supplier/overview' : '/dashboard/delivery/overview',
    },
    isDemo: target.isDemo,
  });

  await recordAudit({
    actor: req.user,
    action: 'USER_VERIFIED',
    targetType: 'user',
    targetId: target._id,
    details: {
      role: target.role,
      verificationStatus: target.verificationStatus,
      ...(target.verificationNote ? { verificationNote: target.verificationNote } : {}),
    },
  });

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
  if (normalizeRole(target.role) === CANONICAL_ROLES.SUPER_ADMIN && normalizeRole(req.user.role) !== CANONICAL_ROLES.SUPER_ADMIN) {
    return res.status(403).json({ success: false, message: 'Only a Super Admin can suspend a Super Admin account' });
  }

  target.isSuspended = Boolean(req.body.isSuspended);
  target.accountStatus = target.isSuspended
    ? 'suspended'
    : (target.verificationStatus === 'verified' ? 'active' : target.verificationStatus === 'rejected' ? 'rejected' : 'pending');
  target.suspensionReason = req.body.reason || (target.isSuspended ? 'Suspended by administrator' : '');
  if (target.isSuspended) target.tokenVersion = (target.tokenVersion ?? 0) + 1;
  await target.save();

  await recordAudit({
    actor: req.user,
    action: target.isSuspended ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
    targetType: 'user',
    targetId: target._id,
    details: { reason: target.suspensionReason },
  });

  res.json({ success: true, message: target.isSuspended ? 'Account suspended' : 'Account reactivated', data: publicUser(target) });
}

export async function updateUserRole(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  const target = await User.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!target) return res.status(404).json({ success: false, message: 'User not found' });
  if (target._id.equals(req.user._id)) {
    return res.status(400).json({ success: false, message: 'Cannot change your own role' });
  }

  const nextRole = String(req.body?.role || '').trim().toLowerCase();
  if (!isValidRole(nextRole)) {
    return res.status(400).json({ success: false, message: 'Invalid role specified' });
  }

  const previousRole = target.role;
  target.role = nextRole;
  target.profileCompleted = true;
  target.tokenVersion = (target.tokenVersion ?? 0) + 1;
  await target.save();

  await recordAudit({
    actor: req.user,
    action: 'USER_ROLE_UPDATED',
    targetType: 'user',
    targetId: target._id,
    details: {
      previousRole,
      newRole: target.role,
      canonicalRole: normalizeRole(target.role),
    },
  });

  res.json({
    success: true,
    message: `User role updated to ${target.role}`,
    data: publicUser(target),
  });
}

export async function listAdminProducts(req, res) {
  const { lowStock, moderationStatus, supplierId, page, limit } = req.query;
  const query = { ...demoFilterForUser(req.user) };
  if (moderationStatus && moderationStatus !== 'all') query.moderationStatus = moderationStatus;
  if (supplierId) query.supplierId = supplierId;
  if (lowStock === 'true') query.$expr = { $lte: ['$availableStock', '$lowStockThreshold'] };

  const hasPaging = page !== undefined || limit !== undefined;
  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = hasPaging ? Math.min(100, Math.max(1, Number(limit) || 20)) : 200;
  const skip = hasPaging ? (parsedPage - 1) * parsedLimit : 0;

  const [products, total] = await Promise.all([
    Product.find(query).sort({ createdAt: -1 }).skip(skip).limit(parsedLimit).lean(),
    Product.countDocuments(query),
  ]);

  res.json({
    success: true,
    message: 'Products fetched',
    data: products.map(toLegacyProduct),
    meta: { page: parsedPage, limit: parsedLimit, total, totalPages: Math.max(1, Math.ceil(total / parsedLimit)) },
  });
}

export async function moderateProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
  const product = await Product.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  product.moderationStatus = req.body.moderationStatus;
  product.moderationNote = req.body.moderationNote !== undefined ? String(req.body.moderationNote).trim() : product.moderationNote;
  product.reviewedBy = req.user._id;
  product.reviewedAt = new Date();
  if (['removed', 'rejected', 'changes_requested'].includes(req.body.moderationStatus)) {
    product.isAvailable = false;
  } else if (['active', 'approved'].includes(req.body.moderationStatus)) {
    product.isAvailable = true;
  }
  await product.save();

  if (product.supplierUserId) {
    await createNotification({
      userId: product.supplierUserId,
      type: 'product_moderation',
      title: `Product ${product.moderationStatus}: ${product.name}`,
      message: product.moderationNote
        ? `Review update for "${product.name}" (${product.moderationStatus}): ${product.moderationNote}`
        : `Reviewer updated moderation status of "${product.name}" to ${product.moderationStatus}.`,
      metadata: { entityType: 'product', entityId: product._id.toString(), link: '/dashboard/supplier/inventory' },
      isDemo: product.isDemo,
    });
  }

  await recordAudit({
    actor: req.user,
    action: 'PRODUCT_MODERATED',
    targetType: 'product',
    targetId: product._id,
    details: {
      moderationStatus: product.moderationStatus,
      ...(product.moderationNote ? { moderationNote: product.moderationNote } : {}),
    },
  });

  res.json({ success: true, message: 'Product moderation updated', data: toLegacyProduct(product) });
}

export async function listAdminOrders(req, res) {
  const { page, limit } = req.query;
  const query = demoFilterForUser(req.user);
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

export async function listAdminGroupOrders(req, res) {
  const { page, limit } = req.query;
  const query = demoFilterForUser(req.user);
  const hasPaging = page !== undefined || limit !== undefined;
  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = hasPaging ? Math.min(100, Math.max(1, Number(limit) || 20)) : 200;
  const skip = hasPaging ? (parsedPage - 1) * parsedLimit : 0;

  const [groups, total] = await Promise.all([
    GroupOrder.find(query).sort({ createdAt: -1 }).skip(skip).limit(parsedLimit).lean(),
    GroupOrder.countDocuments(query),
  ]);
  res.json({
    success: true,
    message: 'Group orders fetched',
    data: groups.map((g) => ({ ...g, id: g._id.toString() })),
    meta: { page: parsedPage, limit: parsedLimit, total, totalPages: Math.max(1, Math.ceil(total / parsedLimit)) },
  });
}

export async function listAdminEnquiries(req, res) {
  const EnquiryModel = mongoose.models.Enquiry;
  if (!EnquiryModel) {
    return res.json({
      success: true,
      message: 'Enquiries fetched',
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });
  }
  const filter = demoFilterForUser(req.user);
  const enquiries = await EnquiryModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  return res.json({
    success: true,
    message: 'Enquiries fetched',
    data: enquiries.map((e) => ({ ...e, id: e._id.toString() })),
  });
}

export async function listAdminDeliveries(req, res) {
  const query = demoFilterForUser(req.user);
  const deliveries = await Delivery.find(query).sort({ createdAt: -1 }).limit(200).lean();
  res.json({ success: true, message: 'Deliveries fetched', data: deliveries.map((d) => ({ ...d, id: d._id.toString() })) });
}

export async function listDisputes(req, res) {
  const query = { ...demoFilterForUser(req.user) };
  if (req.query.status && req.query.status !== 'all') query.status = req.query.status;
  const disputes = await Dispute.find(query).sort({ createdAt: -1 }).lean();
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

  await createNotification({
    userId: dispute.userId,
    type: 'dispute_resolved',
    title: `Dispute ${dispute.status}: ${dispute.subject}`,
    message: dispute.resolutionNote || `Your dispute status was updated to ${dispute.status}.`,
    metadata: { entityType: 'dispute', entityId: dispute._id.toString(), link: '/dashboard/shopkeeper/payments' },
    isDemo: dispute.isDemo,
  });

  await recordAudit({
    actor: req.user,
    action: 'DISPUTE_UPDATED',
    targetType: 'dispute',
    targetId: dispute._id,
    details: { status: dispute.status, resolutionNote: dispute.resolutionNote },
  });

  res.json({ success: true, message: 'Dispute updated', data: { ...dispute.toObject(), id: dispute._id.toString() } });
}

export async function listAdminVillages(req, res) {
  const filter = demoFilterForUser(req.user);
  const [hubs, orderStats] = await Promise.all([
    VillageHub.find(filter).sort({ createdAt: -1 }).lean(),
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
    ]),
  ]);

  const statsMap = new Map(orderStats.map((s) => [String(s._id || '').toLowerCase(), s]));
  const combined = hubs.map((h) => {
    const stat = statsMap.get(h.name.toLowerCase());
    return {
      ...h,
      id: h._id.toString(),
      totalOrders: stat?.totalOrders || 0,
      totalSavings: stat?.totalSavings || 0,
      totalValue: stat?.totalValue || 0,
    };
  });

  res.json({ success: true, message: 'Village hubs fetched', data: combined });
}

export async function createAdminVillage(req, res) {
  const { name, district, state, pinCode = '', collectionCenterAddress = '', activeShopkeepers = 0 } = req.body;
  const hub = await VillageHub.create({
    name,
    district,
    state,
    pinCode,
    collectionCenterAddress,
    activeShopkeepers: Number(activeShopkeepers) || 0,
    createdBy: req.user._id,
    isDemo: Boolean(req.user.isDemo),
  });

  await recordAudit({
    actor: req.user,
    action: 'VILLAGE_HUB_CREATED',
    targetType: 'village_hub',
    targetId: hub._id,
    details: { name: hub.name, district: hub.district, state: hub.state },
  });

  res.status(201).json({ success: true, message: 'Village hub registered', data: { ...hub.toObject(), id: hub._id.toString() } });
}

export async function listAuditLogs(req, res) {
  const { action, page = 1, limit = 50 } = req.query;
  const query = { ...demoFilterForUser(req.user) };
  if (action && action !== 'all') query.action = action;

  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const skip = (parsedPage - 1) * parsedLimit;

  const [logs, total] = await Promise.all([
    AuditLog.find(query).sort({ createdAt: -1 }).skip(skip).limit(parsedLimit).lean(),
    AuditLog.countDocuments(query),
  ]);

  res.json({
    success: true,
    message: 'Audit logs fetched',
    data: logs.map((l) => ({ ...l, id: l._id.toString() })),
    meta: { page: parsedPage, limit: parsedLimit, total, totalPages: Math.max(1, Math.ceil(total / parsedLimit)) },
  });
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

  await recordAudit({
    actor: req.user,
    action: 'SETTINGS_UPDATED',
    targetType: 'settings',
    targetId: 'global',
    details: update,
  });

  res.json({ success: true, message: 'Platform settings updated', data: settings });
}
