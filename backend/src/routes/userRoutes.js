import { Router } from 'express';
import { body } from 'express-validator';
import { me, updateProfile } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth);

router.get('/me', asyncHandler(me));
router.patch(
  '/me',
  [
    body('username').optional({ checkFalsy: true }).isString().trim().isLength({ min: 3, max: 24 }),
    body('preferredLanguage').optional().isIn(['en', 'te', 'hi']),
    body('name').optional().isString().trim().isLength({ min: 2, max: 100 }),
    validate,
  ],
  asyncHandler(updateProfile),
);

export default router;

