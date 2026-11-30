import { Router } from 'express';
import { body } from 'express-validator';
import {
  createAdminAccount,
  getGlobalAnalytics,
  getSecurityOverview,
  listAdminAccounts,
  updateAdminPermissions,
  updateAdminStatus,
  updateGlobalSettings,
} from '../controllers/superAdminController.js';
import { PERMISSIONS } from '../config/permissions.js';
import { requireAuth } from '../middleware/auth.js';
import { authorize } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, authorize(PERMISSIONS.ADMIN_MANAGE));

router.get('/admins', asyncHandler(listAdminAccounts));
router.post(
  '/admins',
  [
    body('name').trim().isLength({ min: 2, max: 100 }),
    body('email').isEmail().normalizeEmail(),
    body('role').optional().isIn(['admin', 'moderator']),
    validate,
  ],
  asyncHandler(createAdminAccount),
);
router.patch(
  '/admins/:id/permissions',
  [
    body('grant').optional().isArray(),
    body('revoke').optional().isArray(),
    validate,
  ],
  asyncHandler(updateAdminPermissions),
);
router.patch(
  '/admins/:id/status',
  [
    body('accountStatus').isIn(['active', 'suspended', 'disabled']),
    body('reason').optional().isString().trim().isLength({ max: 300 }),
    validate,
  ],
  asyncHandler(updateAdminStatus),
);

router.get('/analytics', asyncHandler(getGlobalAnalytics));
router.get('/security', asyncHandler(getSecurityOverview));
router.put('/settings', authorize(PERMISSIONS.SETTINGS_MANAGE_GLOBAL), asyncHandler(updateGlobalSettings));

export default router;

