import { Router } from 'express';
import { body } from 'express-validator';
import {
  assignDelivery,
  createDeliveryForOrder,
  getDeliveryStats,
  listDeliveries,
  listDeliveryPartners,
  respondAssignment,
  updateDeliveryStatus,
  uploadDeliveryProof,
  verifyDeliveryCode,
} from '../controllers/deliveryController.js';
import { requireAuth, requireCompletedProfile, requireVerifiedAccount } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { imageUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, requireCompletedProfile);

router.get('/stats', requireRole('delivery'), requireVerifiedAccount, asyncHandler(getDeliveryStats));
router.get('/', asyncHandler(listDeliveries));
router.post(
  '/',
  requireRole('supplier', 'admin'),
  requireVerifiedAccount,
  [body('orderId').isMongoId(), validate],
  asyncHandler(createDeliveryForOrder),
);
router.get('/partners', requireRole('supplier', 'admin'), requireVerifiedAccount, asyncHandler(listDeliveryPartners));

router.post(
  '/:id/assign',
  requireRole('supplier', 'admin'),
  requireVerifiedAccount,
  [body('deliveryPartnerId').isMongoId(), validate],
  asyncHandler(assignDelivery),
);

router.post(
  '/:id/respond',
  requireRole('delivery'),
  requireVerifiedAccount,
  [body('action').isIn(['accept', 'decline']), validate],
  asyncHandler(respondAssignment),
);

router.patch(
  '/:id/status',
  requireRole('delivery', 'admin'),
  requireVerifiedAccount,
  [body('status').isIn(['accepted', 'picked_up', 'in_transit', 'delivered']), validate],
  asyncHandler(updateDeliveryStatus),
);

router.post(
  '/:id/proof',
  requireRole('delivery', 'admin'),
  requireVerifiedAccount,
  imageUpload.single('photo'),
  asyncHandler(uploadDeliveryProof),
);

router.post(
  '/:id/verify',
  requireRole('delivery', 'admin'),
  requireVerifiedAccount,
  [body('verificationCode').trim().notEmpty(), validate],
  asyncHandler(verifyDeliveryCode),
);

export default router;
