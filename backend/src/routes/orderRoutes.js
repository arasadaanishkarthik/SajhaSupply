import { Router } from 'express';
import { body } from 'express-validator';
import {
  cancelOrder,
  checkoutCart,
  getInvoice,
  getOrder,
  listOrders,
  supplierOrderAction,
} from '../controllers/orderController.js';
import { requireAuth, requireCompletedProfile, requireVerifiedAccount, requireVerifiedEmail } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, requireCompletedProfile);

router.get('/', asyncHandler(listOrders));
router.post(
  '/checkout',
  requireRole('shopkeeper', 'admin'),
  requireVerifiedEmail,
  [body('deliveryMode').optional().isIn(['individual', 'collection_point']), validate],
  asyncHandler(checkoutCart),
);
router.get('/:id', asyncHandler(getOrder));
router.get('/:id/invoice', asyncHandler(getInvoice));
router.post('/:id/cancel', requireRole('shopkeeper', 'admin'), asyncHandler(cancelOrder));
router.post(
  '/:id/supplier-action',
  requireRole('supplier', 'admin'),
  requireVerifiedAccount,
  [body('status').isIn(['accepted', 'rejected', 'processing', 'dispatched', 'partially_fulfilled']), validate],
  asyncHandler(supplierOrderAction),
);

export default router;
