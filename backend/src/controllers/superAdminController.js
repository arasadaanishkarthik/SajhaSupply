import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Enquiry from '../models/Enquiry.js';
import CollectiveRequest from '../models/CollectiveRequest.js';
import Report from '../models/Report.js';
import SupportTicket from '../models/SupportTicket.js';
import AuditLog from '../models/AuditLog.js';
import RevokedToken from '../models/RevokedToken.js';
import PlatformSettings from '../models/PlatformSettings.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { publicUser } from './authController.js';
import { recordAudit } from '../services/auditService.js';
import { CANONICAL_ROLES, PERMISSIONS, normalizeRole } from '../config/permissions.js';

const ALL_VALID_PERMISSIONS = new Set(Object.values(PERMISSIONS));

export async function listAdminAccounts(req, res) {
  const admins = await User.find({
    role: { $in: [CANONICAL_ROLES.SUPER_ADMIN, CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.MODERATOR] },
    ...demoFilterForUser(req.user),
  }).sort({ createdAt: -1 }).lean();

  res.json({
    success: true,
    message: 'Administrative accounts fetched',
    data: admins.map(publicUser),
  });
}

export async function createAdminAccount(req, res) {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const role = String(req.body.role || CANONICAL_ROLES.ADMIN).trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const username = req.body.username ? String(req.body.username).trim().toLowerCase() : undefined;

  if (![CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.MODERATOR].includes(role)) {
    return res.status(400).json({ success: false, message: 'Role must be admin or moderator' });
  }

  const existing = await User.findOne({ $or: [{ email }, ...(username ? [{ username }] : [])] });
  if (existing) {
    return res.status(409).json({ success: false, message: 'Email or username already exists' });
  }

  const passwordHash = req.body.password ? await bcrypt.hash(String(req.body.password), 10) : undefined;
  const created = await User.create({
    name,
    email,
    phone,
    ...(username ? { username } : {}),
    ...(passwordHash ? { passwordHash } : {}),
    role,
    authProvider: 'supabase',
    profileCompleted: true,
    accountStatus: 'active',
    verificationStatus: 'verified',
    isEmailVerified: true,
    customPermissions: Array.isArray(req.body.customPermissions)
      ? req.body.customPermissions.filter((p) => ALL_VALID_PERMISSIONS.has(p))
      : [],
    isDemo: Boolean(req.user.isDemo),
  });

  await recordAudit({
    actor: req.user,
    action: 'ADMIN_CREATED',
    targetType: 'user',
    targetId: created._id,
    details: { role: created.role, email: created.email },
  });

  res.status(201).json({
    success: true,
    message: 'Administrative account created',
    data: publicUser(created),
  });
}

export async function updateAdminPermissions(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  const target = await User.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!target) return res.status(404).json({ success: false, message: 'User not found' });

  const targetCanonical = normalizeRole(target.role);
  if (![CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.MODERATOR].includes(targetCanonical)) {
    return res.status(400).json({ success: false, message: 'Permissions can only be customized for Admin or Moderator accounts' });
  }

  const grantList = Array.isArray(req.body.grant) ? req.body.grant : [];
  const revokeList = Array.isArray(req.body.revoke) ? req.body.revoke : [];
  const invalid = [...grantList, ...revokeList].filter((p) => !ALL_VALID_PERMISSIONS.has(p));
  if (invalid.length > 0) {
    return res.status(400).json({ success: false, message: `Invalid permissions: ${invalid.join(', ')}` });
  }

  const customSet = new Set(target.customPermissions || []);
  const revokedSet = new Set(target.revokedPermissions || []);

  for (const perm of grantList) {
    customSet.add(perm);
    revokedSet.delete(perm);
  }
  for (const perm of revokeList) {
    revokedSet.add(perm);
    customSet.delete(perm);
  }

  target.customPermissions = [...customSet];
  target.revokedPermissions = [...revokedSet];
  target.tokenVersion = (target.tokenVersion ?? 0) + 1;
  await target.save();

  await recordAudit({
    actor: req.user,
    action: 'ADMIN_PERMISSIONS_UPDATED',
    targetType: 'user',
    targetId: target._id,
    details: { grant: grantList, revoke: revokeList },
  });

  res.json({
    success: true,
    message: 'Permissions updated',
    data: publicUser(target),
  });
}

export async function updateAdminStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  const target = await User.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!target) return res.status(404).json({ success: false, message: 'User not found' });
  if (target._id.equals(req.user._id)) {
    return res.status(400).json({ success: false, message: 'Cannot deactivate your own Super Admin account' });
  }

  const nextStatus = req.body.accountStatus;
  target.accountStatus = nextStatus;
  target.isSuspended = nextStatus === 'suspended' || nextStatus === 'disabled';
  target.suspensionReason = target.isSuspended ? String(req.body.reason || `Set to ${nextStatus} by Super Admin`) : '';
  if (target.isSuspended) {
    target.tokenVersion = (target.tokenVersion ?? 0) + 1;
  }
  await target.save();

  await recordAudit({
    actor: req.user,
    action: 'ADMIN_STATUS_UPDATED',
    targetType: 'user',
    targetId: target._id,
    details: { accountStatus: target.accountStatus, reason: target.suspensionReason },
  });

  res.json({
    success: true,
    message: `Account status updated to ${target.accountStatus}`,
    data: publicUser(target),
  });
}

export async function getGlobalAnalytics(req, res) {
  const filter = demoFilterForUser(req.user);

  const [
    users,
    productsCount,
    pendingReviewProducts,
    orders,
    enquiriesCount,
    collectiveCount,
    openReports,
    openTickets,
  ] = await Promise.all([
    User.find(filter).select('role accountStatus verificationStatus').lean(),
    Product.countDocuments({ ...filter, moderationStatus: { $ne: 'removed' } }),
    Product.countDocuments({ ...filter, moderationStatus: 'pending_review' }),
    Order.find(filter).select('totalAmount status').lean(),
    Enquiry.countDocuments(filter),
    CollectiveRequest.countDocuments(filter),
    Report.countDocuments({ ...filter, status: { $in: ['open', 'in_review', 'escalated'] } }),
    SupportTicket.countDocuments({ ...filter, status: { $in: ['open', 'in_progress', 'escalated'] } }),
  ]);

  const roleCounts = {};
  for (const u of users) {
    const canonical = normalizeRole(u.role) || 'unassigned';
    roleCounts[canonical] = (roleCounts[canonical] || 0) + 1;
  }

  const gmv = orders
    .filter((o) => !['rejected', 'cancelled'].includes(o.status))
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  res.json({
    success: true,
    message: 'Global analytics fetched',
    data: {
      totalUsers: users.length,
      roleCounts,
      totalProducts: productsCount,
      pendingReviewProducts,
      totalOrders: orders.length,
      totalGMV: gmv,
      totalEnquiries: enquiriesCount,
      totalCollectiveRequests: collectiveCount,
      openReports,
      openTickets,
    },
  });
}

export async function getSecurityOverview(req, res) {
  const filter = demoFilterForUser(req.user);
  const [suspendedCount, pendingVerificationCount, revokedTokensCount, recentPrivilegedLogs] = await Promise.all([
    User.countDocuments({ ...filter, isSuspended: true }),
    User.countDocuments({ ...filter, verificationStatus: 'pending' }),
    RevokedToken.countDocuments(),
    AuditLog.find({
      ...filter,
      action: { $in: ['ADMIN_CREATED', 'ADMIN_PERMISSIONS_UPDATED', 'ADMIN_STATUS_UPDATED', 'USER_ROLE_UPDATED', 'GLOBAL_SETTINGS_UPDATED', 'USER_SUSPENDED'] },
    }).sort({ createdAt: -1 }).limit(25).lean(),
  ]);

  res.json({
    success: true,
    message: 'Security overview fetched',
    data: {
      suspendedUsers: suspendedCount,
      pendingVerificationUsers: pendingVerificationCount,
      revokedTokens: revokedTokensCount,
      recentPrivilegedLogs: recentPrivilegedLogs.map((l) => ({ ...l, id: l._id.toString() })),
    },
  });
}

export async function updateGlobalSettings(req, res) {
  const updates = {};
  for (const key of ['minBulkThreshold', 'platformFeePercent', 'autoAssignDelivery', 'requireProductModeration', 'emailAlerts', 'smsAlertsToVillages']) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  updates.updatedBy = req.user._id;

  const settings = await PlatformSettings.findOneAndUpdate(
    { key: 'global' },
    { $set: updates },
    { upsert: true, new: true, runValidators: true },
  );

  await recordAudit({
    actor: req.user,
    action: 'GLOBAL_SETTINGS_UPDATED',
    targetType: 'settings',
    targetId: settings._id,
    details: updates,
  });

  res.json({
    success: true,
    message: 'Global platform settings updated',
    data: settings,
  });
}

