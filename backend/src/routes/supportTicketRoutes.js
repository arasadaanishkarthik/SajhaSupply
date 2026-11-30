import { Router } from 'express';
import { body } from 'express-validator';
import {
  createSupportTicket,
  listMySupportTickets,
  replyToSupportTicket,
} from '../controllers/moderationController.js';
import { requireAuth, requireCompletedProfile } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, requireCompletedProfile);

router.get('/mine', asyncHandler(listMySupportTickets));
router.post(
  '/',
  [
    body('subject').trim().notEmpty().isLength({ max: 200 }),
    body('description').trim().notEmpty().isLength({ max: 2000 }),
    body('category').optional().isIn(['account', 'order', 'listing', 'payment', 'delivery', 'other']),
    body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
    validate,
  ],
  asyncHandler(createSupportTicket),
);
router.post(
  '/:id/reply',
  [
    body('message').trim().notEmpty().isLength({ max: 2000 }),
    body('isInternal').optional().isBoolean(),
    validate,
  ],
  asyncHandler(replyToSupportTicket),
);

export default router;

