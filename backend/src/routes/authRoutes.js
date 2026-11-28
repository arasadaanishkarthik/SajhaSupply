import { Router } from 'express';
import { body } from 'express-validator';
import {
  completeProfile,
  getDemoAccounts,
  logout,
  me,
  registerPushToken,
  syncProfile,
  updateProfile,
  uploadOnboardingMedia,
} from '../controllers/authController.js';
import { requireAuth, requireSupabaseToken } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { onboardingUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post(
  '/sync-profile',
  requireSupabaseToken,
  [
    body('name').optional().trim().isLength({ max: 100 }),
    body('phone').optional().isString().isLength({ max: 30 }),
    body('village').optional().isString().isLength({ max: 100 }),
    body('district').optional().isString().isLength({ max: 100 }),
    body('state').optional().isString().isLength({ max: 100 }),
    body('shopName').optional().isString().isLength({ max: 120 }),
    body('company').optional().isString().isLength({ max: 120 }),
    body('role').optional({ nullable: true }).isIn(['shopkeeper', 'supplier', 'delivery', 'admin']),
    validate,
  ],
  asyncHandler(syncProfile),
);

router.post(
  '/complete-profile',
  requireSupabaseToken,
  [
    body('role').isString().notEmpty(),
    body('name').isString().trim().isLength({ min: 2, max: 100 }),
    body('phone').isString().trim().notEmpty(),
    body('address').isString().trim().isLength({ min: 5, max: 300 }),
    body('village').isString().trim().isLength({ min: 2, max: 100 }),
    body('district').isString().trim().isLength({ min: 2, max: 100 }),
    body('state').isString().trim().isLength({ min: 2, max: 100 }),
    body('pinCode').isString().trim().notEmpty(),
    body('gstNumber').optional({ checkFalsy: true }).isString().trim().isLength({ max: 20 }),
    body('shopName').optional({ checkFalsy: true }).isString().trim().isLength({ max: 120 }),
    body('shopType').optional({ checkFalsy: true }).isString().trim().isLength({ max: 80 }),
    body('company').optional({ checkFalsy: true }).isString().trim().isLength({ max: 120 }),
    body('businessType').optional({ checkFalsy: true }).isString().trim().isLength({ max: 80 }),
    body('productCategories').optional().isArray({ max: 20 }),
    body('profilePhotoUrl').optional({ checkFalsy: true }).isString().isLength({ max: 500 }),
    body('verificationDocumentUrls').optional().isArray({ max: 5 }),
    validate,
  ],
  asyncHandler(completeProfile),
);

router.post(
  '/onboarding-upload',
  requireSupabaseToken,
  onboardingUpload.single('file'),
  asyncHandler(uploadOnboardingMedia),
);

router.get('/demo-accounts', asyncHandler(getDemoAccounts));
router.post('/logout', requireAuth, asyncHandler(logout));
router.get('/me', requireAuth, asyncHandler(me));
router.patch('/profile', requireAuth, asyncHandler(updateProfile));
router.post(
  '/push-token',
  requireAuth,
  [
    body('token').isString().notEmpty().isLength({ max: 500 }),
    body('platform').optional().isIn(['android', 'ios', 'web']),
    validate,
  ],
  asyncHandler(registerPushToken),
);
router.get('/admin-only', requireAuth, requireRole('admin'), (req, res) => {
  res.json({ success: true, message: 'Admin access granted', data: { role: req.user.role, isDemo: Boolean(req.user.isDemo) } });
});

export default router;
