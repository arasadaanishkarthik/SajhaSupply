import { Router } from 'express';
import { body } from 'express-validator';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from '../controllers/notificationController.js';
import { createDispute, listDisputes } from '../controllers/disputeController.js';
import { requireAuth, requireCompletedProfile } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(listNotifications));
router.patch('/read-all', asyncHandler(markAllNotificationsRead));
router.patch('/preferences', asyncHandler(updateNotificationPreferences));
router.patch('/:id/read', asyncHandler(markNotificationRead));

router.get('/disputes', requireCompletedProfile, asyncHandler(listDisputes));
router.post(
  '/disputes',
  requireCompletedProfile,
  [body('subject').trim().notEmpty().isLength({ max: 160 }), body('description').trim().notEmpty().isLength({ max: 2000 }), validate],
  asyncHandler(createDispute),
);

export default router;
