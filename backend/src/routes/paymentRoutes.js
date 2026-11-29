import { Router } from 'express';
import { body } from 'express-validator';
import {
  createPaymentOrder,
  getPaymentConfig,
  handlePaymentWebhook,
  listPaymentTransactions,
  verifyPaymentSignature,
} from '../controllers/paymentController.js';
import { requireAuth, requireCompletedProfile, requireVerifiedEmail } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/webhook', asyncHandler(handlePaymentWebhook));

router.use(requireAuth, requireCompletedProfile);
router.get('/config', asyncHandler(getPaymentConfig));
router.get('/', asyncHandler(listPaymentTransactions));
router.post(
  '/create-order',
  requireRole('shopkeeper', 'admin'),
  requireVerifiedEmail,
  [body('orderId').isMongoId(), validate],
  asyncHandler(createPaymentOrder),
);
router.post(
  '/verify',
  requireRole('shopkeeper', 'admin'),
  [
    body('gatewayOrderId').isString().notEmpty(),
    body('gatewayPaymentId').isString().notEmpty(),
    body('signature').isString().notEmpty(),
    validate,
  ],
  asyncHandler(verifyPaymentSignature),
);

export default router;
