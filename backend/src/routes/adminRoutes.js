import { Router } from 'express';
import { body } from 'express-validator';
import {
  createAdminVillage,
  getAdminOverview,
  getAdminReports,
  getSettings,
  listAdminDeliveries,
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
  verifyPartnerUser,
} from '../controllers/adminController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { requireNonDemoAdmin } from '../utils/demoConfig.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/overview', asyncHandler(getAdminOverview));
router.get('/reports', asyncHandler(getAdminReports));
router.get('/audit-logs', asyncHandler(listAuditLogs));
router.get('/users', asyncHandler(listUsers));
router.patch('/users/:id/verify', [body('verificationStatus').isIn(['pending', 'verified', 'rejected']), validate], asyncHandler(verifyPartnerUser));
router.patch('/users/:id/suspend', [body('isSuspended').isBoolean(), validate], asyncHandler(suspendUser));
router.get('/products', asyncHandler(listAdminProducts));
router.patch('/products/:id/moderate', [body('moderationStatus').isIn(['active', 'flagged', 'removed']), validate], asyncHandler(moderateProduct));
router.get('/orders', asyncHandler(listAdminOrders));
router.get('/group-orders', asyncHandler(listAdminGroupOrders));
router.get('/deliveries', asyncHandler(listAdminDeliveries));
router.get('/villages', asyncHandler(listAdminVillages));
router.post(
  '/villages',
  [
    body('name').trim().notEmpty().isLength({ max: 100 }),
    body('district').trim().notEmpty().isLength({ max: 100 }),
    body('state').trim().notEmpty().isLength({ max: 100 }),
    validate,
  ],
  asyncHandler(createAdminVillage),
);
router.get('/disputes', asyncHandler(listDisputes));
router.patch('/disputes/:id', [body('status').isIn(['open', 'in_review', 'resolved', 'dismissed']), validate], asyncHandler(resolveDispute));
router.get('/settings', asyncHandler(getSettings));
router.put('/settings', requireNonDemoAdmin, asyncHandler(updateSettings));

export default router;
