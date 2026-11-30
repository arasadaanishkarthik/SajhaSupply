import { Router } from 'express';
import { body } from 'express-validator';
import { createReport, listMyReports } from '../controllers/moderationController.js';
import { requireAuth, requireCompletedProfile } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, requireCompletedProfile);

router.get('/mine', asyncHandler(listMyReports));
router.post(
  '/',
  [
    body('reportType').isIn(['listing', 'user', 'order', 'complaint']),
    body('reason').trim().notEmpty().isLength({ max: 200 }),
    body('description').optional().isString().trim().isLength({ max: 2000 }),
    body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
    validate,
  ],
  asyncHandler(createReport),
);

export default router;

