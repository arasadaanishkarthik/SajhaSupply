import { Router } from 'express';
import { body, query } from 'express-validator';
import {
  checkUsernameAvailability,
  completeProfile,
  getDemoAccounts,
  loginWithUsername,
  logout,
  me,
  registerLocalAccount,
  registerRoleProfile,
  registerPushToken,
  syncProfile,
  updateProfile,
  uploadOnboardingMedia,
} from '../controllers/authController.js';
import { requireAuth, requireSupabaseToken } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { ALL_SUPPORTED_ROLES } from '../config/permissions.js';
import { onboardingUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
const setRegistrationRole = (role) => (req, _res, next) => {
  req.registrationRole = role;
  next();
};
const registrationValidators = [
  body('email').optional().isEmail().trim(),
  body('username').isString().trim().isLength({ min: 3, max: 24 }),
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('phone').optional().isString().trim().isLength({ min: 10, max: 30 }),
  body('mobile').optional().isString().trim().isLength({ min: 10, max: 30 }),
  body('village').isString().trim().isLength({ min: 2, max: 100 }),
  body('district').isString().trim().isLength({ min: 2, max: 100 }),
  body('state').isString().trim().isLength({ min: 2, max: 100 }),
  body('pinCode').isString().trim().isLength({ min: 6, max: 6 }),
  body('role').optional().isIn(ALL_SUPPORTED_ROLES),
  body('preferredLanguage').optional().isIn(['en', 'te', 'hi']),
  body('address').optional().isString().trim().isLength({ max: 300 }),
];

router.get(
  '/check-username',
  [query('username').isString().trim().isLength({ min: 1, max: 30 }), validate],
  asyncHandler(checkUsernameAvailability),
);

const loginValidators = [
  body('identifier').optional().isString().trim().isLength({ max: 150 }),
  body('username').optional().isString().trim().isLength({ max: 150 }),
  body('email').optional().isString().trim().isLength({ max: 150 }),
  body('password').isString().notEmpty().isLength({ max: 200 }),
  body('role').optional().isIn(ALL_SUPPORTED_ROLES),
  validate,
];

router.post('/login', loginValidators, asyncHandler(loginWithUsername));

router.post(
  '/register',
  requireSupabaseToken,
  asyncHandler(syncProfile),
);

router.post(
  '/register-account',
  [
    body('email').isEmail().trim().normalizeEmail(),
    body('password').isString().isLength({ min: 6, max: 200 }),
    ...registrationValidators,
    validate,
  ],
  asyncHandler(registerLocalAccount),
);

router.post('/username-login', loginValidators, asyncHandler(loginWithUsername));

router.post(
  '/register/shopkeeper',
  requireSupabaseToken,
  setRegistrationRole('shopkeeper'),
  [
    ...registrationValidators,
    body('shopName').isString().trim().isLength({ min: 2, max: 120 }),
    body('shopType').isString().trim().isLength({ min: 2, max: 80 }),
    validate,
  ],
  asyncHandler(registerRoleProfile),
);

router.post(
  '/register/supplier',
  requireSupabaseToken,
  setRegistrationRole('supplier'),
  [
    ...registrationValidators,
    body('companyName').isString().trim().isLength({ min: 2, max: 120 }),
    body('supplierType').isString().trim().isLength({ min: 2, max: 80 }),
    body('businessAddress').isString().trim().isLength({ min: 5, max: 300 }),
    body('businessDescription').optional().isString().trim().isLength({ max: 1000 }),
    validate,
  ],
  asyncHandler(registerRoleProfile),
);

router.post(
  '/register/delivery',
  requireSupabaseToken,
  setRegistrationRole('delivery'),
  [
    ...registrationValidators,
    body('vehicleType').isString().trim().notEmpty().isLength({ max: 80 }),
    body('vehicleNumber').isString().trim().notEmpty().isLength({ max: 30 }),
    body('licenseNumber').isString().trim().notEmpty().isLength({ max: 40 }),
    validate,
  ],
  asyncHandler(registerRoleProfile),
);

router.post(
  '/sync-profile',
  requireSupabaseToken,
  [
    body('username').optional({ checkFalsy: true }).isString().trim().isLength({ min: 3, max: 24 }),
    body('preferredLanguage').optional().isIn(['en', 'te', 'hi']),
    body('name').optional().trim().isLength({ max: 100 }),
    body('phone').optional().isString().isLength({ max: 30 }),
    body('village').optional().isString().isLength({ max: 100 }),
    body('district').optional().isString().isLength({ max: 100 }),
    body('state').optional().isString().isLength({ max: 100 }),
    body('shopName').optional().isString().isLength({ max: 120 }),
    body('company').optional().isString().isLength({ max: 120 }),
    body('role').optional({ nullable: true }).isIn(ALL_SUPPORTED_ROLES),
    validate,
  ],
  asyncHandler(syncProfile),
);

router.post(
  '/complete-profile',
  requireSupabaseToken,
  [
    body('role').isString().notEmpty(),
    body('username').optional({ checkFalsy: true }).isString().trim().isLength({ min: 3, max: 24 }),
    body('preferredLanguage').optional().isIn(['en', 'te', 'hi']),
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
    body('businessDescription').optional({ checkFalsy: true }).isString().trim().isLength({ max: 1000 }),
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
router.get('/permissions', requireAuth, (req, res) => {
  res.json({
    success: true,
    message: 'Permissions fetched',
    data: {
      role: req.user.role || null,
      canonicalRole: req.canonicalRole || null,
      permissions: req.permissions || [],
      accountStatus: req.user.accountStatus,
      verificationStatus: req.user.verificationStatus,
    },
  });
});
router.patch(
  '/profile',
  requireAuth,
  [
    body('username').optional({ checkFalsy: true }).isString().trim().isLength({ min: 3, max: 24 }),
    body('preferredLanguage').optional().isIn(['en', 'te', 'hi']),
    body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
    validate,
  ],
  asyncHandler(updateProfile),
);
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
