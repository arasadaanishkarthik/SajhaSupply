import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { body } from 'express-validator';
import { register, login, me, forgotPassword, resetPassword } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.post('/register', [body('name').trim().notEmpty().isLength({ max: 100 }), body('email').isEmail().normalizeEmail(), body('password').isLength({ min: 8 }), body('phone').optional().isString().isLength({ max: 30 }), body('village').optional().isString().isLength({ max: 100 }), body('role').optional().isIn(['shopkeeper', 'supplier', 'delivery']), validate], asyncHandler(register));
router.post('/login', [body('email').isEmail().normalizeEmail(), body('password').isString().notEmpty(), validate], asyncHandler(login));
router.post('/forgot-password', rateLimit({ windowMs: 60 * 1000, limit: 4, standardHeaders: true, legacyHeaders: false }), [body('email').isEmail().normalizeEmail(), validate], asyncHandler(forgotPassword));
router.post('/reset-password', [body('token').isLength({ min: 32, max: 200 }), body('password').isLength({ min: 8, max: 200 }), validate], asyncHandler(resetPassword));
router.get('/me', requireAuth, asyncHandler(me));
router.get('/admin-only', requireAuth, requireRole('admin'), (req, res) => {
  res.json({ success: true, message: 'Admin access granted', data: { role: req.user.role } });
});
export default router;
