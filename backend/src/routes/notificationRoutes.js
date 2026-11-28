import { Router } from 'express';
import { body } from 'express-validator';
import {
  createDispute,
  listMyDisputes,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(listNotificationsPlaceholder));
async function listNotificationsPlaceholder(req, res) {
  const { listNotifications } = await import('../controllers/notificationController.js');
  return listNotifications(req, res);
}

router.patch('/read-all', asyncHandler(markAllNotificationsRead));
router.patch('/preferences', asyncHandler(updateNotificationPreferences));
router.patch('/:id/read', asyncHandler(markNotificationRead));

router.get('/disputes', asyncHandler(listMyDisputes));
router.post(
  '/disputes',
  [body('subject').trim().notEmpty().isLength({ max: 160 }), body('description').trim().notEmpty().isLength({ max: 2000 }), validate],
  asyncHandler(createDispute),
);

export default router;
