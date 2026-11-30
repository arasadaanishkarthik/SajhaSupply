import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Report from '../models/Report.js';
import SupportTicket from '../models/SupportTicket.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import { demoFilterForUser } from '../utils/demoConfig.js';
import { createNotification } from '../services/notificationService.js';
import { recordAudit } from '../services/auditService.js';
import { CANONICAL_ROLES, normalizeRole } from '../config/permissions.js';

function slugify(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function notifyAdminsAndModerators({ title, message, type, entityType, entityId, link, isDemo = false, adminsOnly = false }) {
  const roles = adminsOnly
    ? [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN]
    : [CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN, CANONICAL_ROLES.MODERATOR];

  const staff = await User.find({
    role: { $in: roles },
    isSuspended: { $ne: true },
    isDemo: Boolean(isDemo),
  }).select('_id').lean();

  await Promise.all(
    staff.map((member) =>
      createNotification({
        userId: member._id,
        type,
        title,
        message,
        metadata: { entityType, entityId: String(entityId), link },
        isDemo,
      }),
    ),
  );
}

// --- Category Management ---

export async function listCategories(req, res) {
  const query = { ...demoFilterForUser(req.user) };
  if (req.query.activeOnly === 'true') {
    query.isActive = true;
  }
  const categories = await Category.find(query).sort({ name: 1 }).lean();
  res.json({
    success: true,
    message: 'Categories fetched',
    data: categories.map((c) => ({ ...c, id: c._id.toString() })),
  });
}

export async function createCategory(req, res) {
  const name = String(req.body.name || '').trim();
  const slug = slugify(req.body.slug || name);
  if (!slug) {
    return res.status(400).json({ success: false, message: 'Valid category name is required' });
  }

  const isDemo = Boolean(req.user?.isDemo);
  const existing = await Category.findOne({ slug, isDemo });
  if (existing) {
    return res.status(409).json({ success: false, message: 'Category with this name or slug already exists' });
  }

  const category = await Category.create({
    name,
    slug,
    description: String(req.body.description || '').trim(),
    unitOptions: Array.isArray(req.body.unitOptions) && req.body.unitOptions.length
      ? req.body.unitOptions.map((u) => String(u).trim()).filter(Boolean)
      : undefined,
    isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
    createdBy: req.user._id,
    isDemo,
  });

  await recordAudit({
    actor: req.user,
    action: 'CATEGORY_CREATED',
    targetType: 'category',
    targetId: category._id,
    details: { name: category.name, slug: category.slug },
  });

  res.status(201).json({
    success: true,
    message: 'Category created',
    data: { ...category.toObject(), id: category._id.toString() },
  });
}

export async function updateCategory(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Category not found' });
  }
  const category = await Category.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!category) return res.status(404).json({ success: false, message: 'Category not found' });

  if (req.body.name !== undefined) {
    category.name = String(req.body.name).trim();
    if (!req.body.slug) {
      category.slug = slugify(category.name);
    }
  }
  if (req.body.slug !== undefined) {
    category.slug = slugify(req.body.slug);
  }
  if (req.body.description !== undefined) {
    category.description = String(req.body.description).trim();
  }
  if (Array.isArray(req.body.unitOptions)) {
    category.unitOptions = req.body.unitOptions.map((u) => String(u).trim()).filter(Boolean);
  }
  if (req.body.isActive !== undefined) {
    category.isActive = Boolean(req.body.isActive);
  }

  await category.save();

  await recordAudit({
    actor: req.user,
    action: 'CATEGORY_UPDATED',
    targetType: 'category',
    targetId: category._id,
    details: { name: category.name, isActive: category.isActive },
  });

  res.json({
    success: true,
    message: 'Category updated',
    data: { ...category.toObject(), id: category._id.toString() },
  });
}

export async function deleteCategory(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Category not found' });
  }
  const category = await Category.findOneAndDelete({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!category) return res.status(404).json({ success: false, message: 'Category not found' });

  await recordAudit({
    actor: req.user,
    action: 'CATEGORY_DELETED',
    targetType: 'category',
    targetId: category._id,
    details: { name: category.name, slug: category.slug },
  });

  res.json({ success: true, message: 'Category deleted' });
}

// --- Reports (Reported Listings, Reported Users, Complaints) ---

export async function createReport(req, res) {
  const { reportType, targetId = '', reason, description = '', priority = 'medium' } = req.body;
  let targetModel = 'None';
  let reportedUserId = null;

  if (reportType === 'listing' && mongoose.isValidObjectId(targetId)) {
    targetModel = 'Product';
    const product = await Product.findById(targetId).select('supplierUserId').lean();
    if (product?.supplierUserId) reportedUserId = product.supplierUserId;
  } else if (reportType === 'user' && mongoose.isValidObjectId(targetId)) {
    targetModel = 'User';
    reportedUserId = targetId;
  } else if (reportType === 'order' && mongoose.isValidObjectId(targetId)) {
    targetModel = 'Order';
  }

  const report = await Report.create({
    reportType,
    reporterId: req.user._id,
    targetModel,
    targetId: String(targetId || ''),
    reportedUserId,
    reason: String(reason).trim(),
    description: String(description).trim(),
    priority,
    isDemo: Boolean(req.user.isDemo),
  });

  await notifyAdminsAndModerators({
    title: `New ${reportType} report`,
    message: `${req.user.name} submitted a ${reportType} report: ${report.reason}`,
    type: 'report_update',
    entityType: 'report',
    entityId: report._id,
    link: '/dashboard/admin/orders',
    isDemo: report.isDemo,
  });

  res.status(201).json({
    success: true,
    message: 'Report submitted successfully',
    data: { ...report.toObject(), id: report._id.toString() },
  });
}

export async function listMyReports(req, res) {
  const reports = await Report.find({
    reporterId: req.user._id,
    ...demoFilterForUser(req.user),
  }).sort({ createdAt: -1 }).lean();

  res.json({
    success: true,
    message: 'My reports fetched',
    data: reports.map((r) => ({ ...r, id: r._id.toString() })),
  });
}

export async function listModerationReports(req, res) {
  const { reportType, status, priority, escalated } = req.query;
  const query = { ...demoFilterForUser(req.user) };
  if (reportType && reportType !== 'all') query.reportType = reportType;
  if (status && status !== 'all') query.status = status;
  if (priority && priority !== 'all') query.priority = priority;
  if (escalated === 'true') query.escalatedToAdmin = true;

  const reports = await Report.find(query)
    .populate('reporterId', 'name email role')
    .populate('reportedUserId', 'name email role accountStatus verificationStatus')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    message: 'Moderation reports fetched',
    data: reports.map((r) => ({ ...r, id: r._id.toString() })),
  });
}

export async function updateModerationReport(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Report not found' });
  }
  const report = await Report.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!report) return res.status(404).json({ success: false, message: 'Report not found' });

  if (req.body.status) {
    report.status = req.body.status;
    if (['resolved', 'dismissed'].includes(req.body.status)) {
      report.resolvedBy = req.user._id;
      report.resolvedAt = new Date();
    }
  }
  if (req.body.resolutionNote !== undefined) {
    report.resolutionNote = String(req.body.resolutionNote).trim();
  }
  if (req.body.internalNote) {
    report.internalNotes.push({
      authorId: req.user._id,
      authorName: req.user.name,
      authorRole: normalizeRole(req.user.role) || req.user.role,
      note: String(req.body.internalNote).trim(),
    });
  }
  if (req.body.assignedTo && mongoose.isValidObjectId(req.body.assignedTo)) {
    report.assignedTo = req.body.assignedTo;
  }

  await report.save();

  if (['resolved', 'dismissed'].includes(report.status)) {
    await createNotification({
      userId: report.reporterId,
      type: 'report_update',
      title: `Report ${report.status}`,
      message: report.resolutionNote || `Your ${report.reportType} report has been marked as ${report.status}.`,
      metadata: { entityType: 'report', entityId: report._id.toString() },
      isDemo: report.isDemo,
    });
  }

  await recordAudit({
    actor: req.user,
    action: 'REPORT_REVIEWED',
    targetType: 'report',
    targetId: report._id,
    details: { reportType: report.reportType, status: report.status },
  });

  res.json({
    success: true,
    message: 'Report updated',
    data: { ...report.toObject(), id: report._id.toString() },
  });
}

export async function escalateReportToAdmin(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Report not found' });
  }
  const report = await Report.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!report) return res.status(404).json({ success: false, message: 'Report not found' });

  const reason = String(req.body.escalationReason || req.body.reason || 'Escalated for admin review').trim();
  report.status = 'escalated';
  report.escalatedToAdmin = true;
  report.escalationReason = reason;
  report.escalatedBy = req.user._id;
  report.escalatedAt = new Date();
  report.internalNotes.push({
    authorId: req.user._id,
    authorName: req.user.name,
    authorRole: normalizeRole(req.user.role) || req.user.role,
    note: `Escalated to Admin: ${reason}`,
  });
  await report.save();

  await notifyAdminsAndModerators({
    title: 'Escalated moderation report',
    message: `${req.user.name} escalated a ${report.reportType} report: ${reason}`,
    type: 'case_escalated',
    entityType: 'report',
    entityId: report._id,
    link: '/dashboard/admin/orders',
    isDemo: report.isDemo,
    adminsOnly: true,
  });

  await recordAudit({
    actor: req.user,
    action: 'REPORT_ESCALATED',
    targetType: 'report',
    targetId: report._id,
    details: { reportType: report.reportType, escalationReason: reason },
  });

  res.json({
    success: true,
    message: 'Report escalated to admin',
    data: { ...report.toObject(), id: report._id.toString() },
  });
}

// --- Support Tickets ---

export async function createSupportTicket(req, res) {
  const { subject, category = 'other', description, priority = 'medium' } = req.body;
  const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

  const ticket = await SupportTicket.create({
    ticketNumber,
    userId: req.user._id,
    userRole: normalizeRole(req.user.role) || req.user.role || '',
    subject: String(subject).trim(),
    category,
    description: String(description).trim(),
    priority,
    messages: [
      {
        senderId: req.user._id,
        senderName: req.user.name,
        senderRole: normalizeRole(req.user.role) || req.user.role || '',
        message: String(description).trim(),
        isInternal: false,
      },
    ],
    isDemo: Boolean(req.user.isDemo),
  });

  await notifyAdminsAndModerators({
    title: `New support ticket ${ticket.ticketNumber}`,
    message: `${req.user.name} opened a ticket: ${ticket.subject}`,
    type: 'support_ticket',
    entityType: 'support_ticket',
    entityId: ticket._id,
    link: '/dashboard/admin/orders',
    isDemo: ticket.isDemo,
  });

  res.status(201).json({
    success: true,
    message: 'Support ticket created',
    data: { ...ticket.toObject(), id: ticket._id.toString() },
  });
}

export async function listMySupportTickets(req, res) {
  const tickets = await SupportTicket.find({
    userId: req.user._id,
    ...demoFilterForUser(req.user),
  }).sort({ createdAt: -1 }).lean();

  res.json({
    success: true,
    message: 'My support tickets fetched',
    data: tickets.map((t) => ({
      ...t,
      id: t._id.toString(),
      messages: (t.messages || []).filter((m) => !m.isInternal),
    })),
  });
}

export async function replyToSupportTicket(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Support ticket not found' });
  }
  const ticket = await SupportTicket.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!ticket) return res.status(404).json({ success: false, message: 'Support ticket not found' });

  const actorRole = normalizeRole(req.user.role);
  const isStaff = [CANONICAL_ROLES.MODERATOR, CANONICAL_ROLES.ADMIN, CANONICAL_ROLES.SUPER_ADMIN].includes(actorRole);
  if (!isStaff && !ticket.userId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'Access forbidden' });
  }

  const isInternal = isStaff && Boolean(req.body.isInternal);
  ticket.messages.push({
    senderId: req.user._id,
    senderName: req.user.name,
    senderRole: actorRole || req.user.role || '',
    message: String(req.body.message).trim(),
    isInternal,
  });
  if (isStaff && ticket.status === 'open') {
    ticket.status = 'in_progress';
  }
  await ticket.save();

  if (isStaff && !isInternal) {
    await createNotification({
      userId: ticket.userId,
      type: 'support_ticket',
      title: `Reply on ticket ${ticket.ticketNumber}`,
      message: `${req.user.name} replied to your support ticket "${ticket.subject}".`,
      metadata: { entityType: 'support_ticket', entityId: ticket._id.toString() },
      isDemo: ticket.isDemo,
    });
  }

  res.json({
    success: true,
    message: 'Reply added to support ticket',
    data: { ...ticket.toObject(), id: ticket._id.toString() },
  });
}

export async function listAdminSupportTickets(req, res) {
  const { status, priority, category, escalated } = req.query;
  const query = { ...demoFilterForUser(req.user) };
  if (status && status !== 'all') query.status = status;
  if (priority && priority !== 'all') query.priority = priority;
  if (category && category !== 'all') query.category = category;
  if (escalated === 'true') query.escalatedToAdmin = true;

  const tickets = await SupportTicket.find(query)
    .populate('userId', 'name email role')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    message: 'Support tickets fetched',
    data: tickets.map((t) => ({ ...t, id: t._id.toString() })),
  });
}

export async function updateSupportTicket(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Support ticket not found' });
  }
  const ticket = await SupportTicket.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!ticket) return res.status(404).json({ success: false, message: 'Support ticket not found' });

  if (req.body.status) {
    ticket.status = req.body.status;
    if (['resolved', 'closed'].includes(req.body.status)) {
      ticket.resolvedBy = req.user._id;
      ticket.resolvedAt = new Date();
    }
  }
  if (req.body.priority) ticket.priority = req.body.priority;
  if (req.body.resolutionNote !== undefined) ticket.resolutionNote = String(req.body.resolutionNote).trim();
  if (req.body.assignedTo && mongoose.isValidObjectId(req.body.assignedTo)) {
    ticket.assignedTo = req.body.assignedTo;
  }

  await ticket.save();

  await createNotification({
    userId: ticket.userId,
    type: 'support_ticket',
    title: `Support ticket ${ticket.ticketNumber} ${ticket.status}`,
    message: ticket.resolutionNote || `Your support ticket "${ticket.subject}" status is now ${ticket.status}.`,
    metadata: { entityType: 'support_ticket', entityId: ticket._id.toString() },
    isDemo: ticket.isDemo,
  });

  await recordAudit({
    actor: req.user,
    action: 'SUPPORT_TICKET_UPDATED',
    targetType: 'support_ticket',
    targetId: ticket._id,
    details: { ticketNumber: ticket.ticketNumber, status: ticket.status },
  });

  res.json({
    success: true,
    message: 'Support ticket updated',
    data: { ...ticket.toObject(), id: ticket._id.toString() },
  });
}

export async function escalateSupportTicket(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Support ticket not found' });
  }
  const ticket = await SupportTicket.findOne({ _id: req.params.id, ...demoFilterForUser(req.user) });
  if (!ticket) return res.status(404).json({ success: false, message: 'Support ticket not found' });

  const reason = String(req.body.escalationReason || req.body.reason || 'Escalated for admin review').trim();
  ticket.status = 'escalated';
  ticket.escalatedToAdmin = true;
  ticket.escalationReason = reason;
  ticket.escalatedBy = req.user._id;
  ticket.escalatedAt = new Date();
  ticket.messages.push({
    senderId: req.user._id,
    senderName: req.user.name,
    senderRole: normalizeRole(req.user.role) || req.user.role || '',
    message: `Escalated to Admin: ${reason}`,
    isInternal: true,
  });
  await ticket.save();

  await notifyAdminsAndModerators({
    title: `Escalated ticket ${ticket.ticketNumber}`,
    message: `${req.user.name} escalated support ticket "${ticket.subject}": ${reason}`,
    type: 'case_escalated',
    entityType: 'support_ticket',
    entityId: ticket._id,
    link: '/dashboard/admin/orders',
    isDemo: ticket.isDemo,
    adminsOnly: true,
  });

  await recordAudit({
    actor: req.user,
    action: 'SUPPORT_TICKET_ESCALATED',
    targetType: 'support_ticket',
    targetId: ticket._id,
    details: { ticketNumber: ticket.ticketNumber, escalationReason: reason },
  });

  res.json({
    success: true,
    message: 'Support ticket escalated to admin',
    data: { ...ticket.toObject(), id: ticket._id.toString() },
  });
}

