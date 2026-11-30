import { Router } from 'express';
import { body } from 'express-validator';
import {
  createAdminVillage,
  getAdminOverview,
  getAdminReports,
  getSettings,
  listAdminDeliveries,
  listAdminEnquiries,
  listAdminGroupOrders,
  listAdminOrders,
  listAdminProducts,
  listAdminVillages,
  listAuditLogs,
  listDisputes,
  listUsers,
  moderateProduct,
  resolveDispute,
  suspendUser,
  updateSettings,
  updateUserRole,
  verifyPartnerUser,
} from '../controllers/adminController.js';
import {
  createCategory,
  deleteCategory,
  escalateReportToAdmin,
  escalateSupportTicket,
  listAdminSupportTickets,
  listCategories,
  listModerationReports,
  updateCategory,
  updateModerationReport,
  updateSupportTicket,
} from '../controllers/moderationController.js';
import { ALL_SUPPORTED_ROLES, PERMISSIONS } from '../config/permissions.js';
import { requireAuth } from '../middleware/auth.js';
import { authorize, requireRole } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { requireNonDemoAdmin } from '../utils/demoConfig.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, requireRole('admin', 'moderator'));

router.get('/overview', asyncHandler(getAdminOverview));
router.get('/dashboard', asyncHandler(getAdminOverview));
router.get('/reports', authorize(PERMISSIONS.ANALYTICS_VIEW_LIMITED), asyncHandler(getAdminReports));
router.get('/audit-logs', authorize(PERMISSIONS.AUDIT_VIEW), asyncHandler(listAuditLogs));
router.get('/users', authorize(PERMISSIONS.USERS_MANAGE), asyncHandler(listUsers));
router.patch(
  '/users/:id/role',
  authorize(PERMISSIONS.ADMIN_MANAGE),
  [body('role').isIn(ALL_SUPPORTED_ROLES), validate],
  asyncHandler(updateUserRole),
);
router.patch(
  '/users/:id/verify',
  authorize(PERMISSIONS.USERS_VERIFY),
  [
    body('verificationStatus').isIn(['pending', 'verified', 'changes_requested', 'rejected']),
    body('verificationNote').optional().isString().trim().isLength({ max: 1000 }),
    validate,
  ],
  asyncHandler(verifyPartnerUser),
);
router.patch('/users/:id/suspend', authorize(PERMISSIONS.USERS_SUSPEND), [body('isSuspended').isBoolean(), validate], asyncHandler(suspendUser));
router.patch('/users/:id/status', authorize(PERMISSIONS.USERS_SUSPEND), [body('isSuspended').isBoolean(), validate], asyncHandler(suspendUser));

// Category Management (Admin / Super Admin)
router.get('/categories', authorize(PERMISSIONS.USERS_MANAGE), asyncHandler(listCategories));
router.post(
  '/categories',
  authorize(PERMISSIONS.USERS_MANAGE),
  [
    body('name').trim().notEmpty().isLength({ max: 80 }),
    body('description').optional().isString().trim().isLength({ max: 400 }),
    body('unitOptions').optional().isArray({ max: 20 }),
    validate,
  ],
  asyncHandler(createCategory),
);
router.patch(
  '/categories/:id',
  authorize(PERMISSIONS.USERS_MANAGE),
  [
    body('name').optional().trim().notEmpty().isLength({ max: 80 }),
    body('description').optional().isString().trim().isLength({ max: 400 }),
    body('isActive').optional().isBoolean(),
    validate,
  ],
  asyncHandler(updateCategory),
);
router.delete('/categories/:id', authorize(PERMISSIONS.USERS_MANAGE), asyncHandler(deleteCategory));

// Product Listing Review & Moderation (Moderator / Admin)
router.get('/products', authorize(PERMISSIONS.PRODUCT_MODERATE), asyncHandler(listAdminProducts));
router.patch(
  '/products/:id/moderate',
  authorize(PERMISSIONS.PRODUCT_MODERATE),
  [
    body('moderationStatus').isIn(['pending_review', 'approved', 'active', 'changes_requested', 'rejected', 'flagged', 'removed']),
    body('moderationNote').optional().isString().trim().isLength({ max: 1000 }),
    validate,
  ],
  asyncHandler(moderateProduct),
);

// Order, Enquiry, Collective & Delivery Monitoring
router.get('/orders', authorize(PERMISSIONS.ORDER_READ_ALL), asyncHandler(listAdminOrders));
router.get('/enquiries', authorize(PERMISSIONS.ORDER_READ_ALL), asyncHandler(listAdminEnquiries));
router.get('/group-orders', authorize(PERMISSIONS.COLLECTIVE_MANAGE), asyncHandler(listAdminGroupOrders));
router.get('/deliveries', authorize(PERMISSIONS.DELIVERY_READ_ALL), asyncHandler(listAdminDeliveries));

// Villages
router.get('/villages', authorize(PERMISSIONS.VILLAGES_MANAGE), asyncHandler(listAdminVillages));
router.post(
  '/villages',
  authorize(PERMISSIONS.VILLAGES_MANAGE),
  [
    body('name').trim().notEmpty().isLength({ max: 100 }),
    body('district').trim().notEmpty().isLength({ max: 100 }),
    body('state').trim().notEmpty().isLength({ max: 100 }),
    validate,
  ],
  asyncHandler(createAdminVillage),
);

// Moderation Reports & Escalations (Moderator / Admin)
router.get('/moderation/reports', authorize(PERMISSIONS.LISTINGS_REVIEW_REPORTED), asyncHandler(listModerationReports));
router.patch(
  '/moderation/reports/:id',
  authorize(PERMISSIONS.LISTINGS_REVIEW_REPORTED),
  [
    body('status').optional().isIn(['open', 'in_review', 'escalated', 'resolved', 'dismissed']),
    body('resolutionNote').optional().isString().trim().isLength({ max: 1000 }),
    body('internalNote').optional().isString().trim().isLength({ max: 1000 }),
    validate,
  ],
  asyncHandler(updateModerationReport),
);
router.post(
  '/moderation/reports/:id/escalate',
  authorize(PERMISSIONS.LISTINGS_REVIEW_REPORTED),
  [body('escalationReason').optional().isString().trim().isLength({ max: 600 }), validate],
  asyncHandler(escalateReportToAdmin),
);

// Support Tickets & Escalations (Moderator / Admin)
router.get('/support-tickets', authorize(PERMISSIONS.SUPPORT_MANAGE), asyncHandler(listAdminSupportTickets));
router.patch(
  '/support-tickets/:id',
  authorize(PERMISSIONS.SUPPORT_MANAGE),
  [
    body('status').optional().isIn(['open', 'in_progress', 'escalated', 'resolved', 'closed']),
    body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
    body('resolutionNote').optional().isString().trim().isLength({ max: 1000 }),
    validate,
  ],
  asyncHandler(updateSupportTicket),
);
router.post(
  '/support-tickets/:id/escalate',
  authorize(PERMISSIONS.SUPPORT_MANAGE),
  [body('escalationReason').optional().isString().trim().isLength({ max: 600 }), validate],
  asyncHandler(escalateSupportTicket),
);

// Disputes & Settings
router.get('/disputes', authorize(PERMISSIONS.DISPUTE_RESOLVE), asyncHandler(listDisputes));
router.patch('/disputes/:id', authorize(PERMISSIONS.DISPUTE_RESOLVE), [body('status').isIn(['open', 'in_review', 'resolved', 'dismissed']), validate], asyncHandler(resolveDispute));
router.get('/settings', authorize(PERMISSIONS.SETTINGS_MANAGE_LIMITED), asyncHandler(getSettings));
router.put('/settings', authorize(PERMISSIONS.SETTINGS_MANAGE_LIMITED), requireNonDemoAdmin, asyncHandler(updateSettings));

export default router;
