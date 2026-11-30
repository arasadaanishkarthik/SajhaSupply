import { Router } from 'express';
import { body } from 'express-validator';
import {
  cancelOrder,
  checkoutCart,
  completeOrder,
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
  '/',
  requireRole('shopkeeper', 'admin'),
  requireVerifiedEmail,
  [body('deliveryMode').optional().isIn(['individual', 'collection_point']), validate],
  asyncHandler(checkoutCart),
);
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
  '/:id/complete',
  requireRole('shopkeeper', 'admin'),
  [body('feedback').optional().isString().trim().isLength({ max: 500 }), validate],
  asyncHandler(completeOrder),
);
router.patch(
  '/:id/status',
  requireRole('supplier', 'admin'),
  requireVerifiedAccount,
  [body('status').isIn(['accepted', 'confirmed', 'preparing', 'ready_for_pickup', 'picked_up', 'delivered', 'completed', 'rejected', 'processing', 'dispatched', 'partially_fulfilled']), validate],
  asyncHandler(supplierOrderAction),
);
router.post(
  '/:id/supplier-action',
  requireRole('supplier', 'admin'),
  requireVerifiedAccount,
  [body('status').isIn(['accepted', 'confirmed', 'preparing', 'ready_for_pickup', 'picked_up', 'delivered', 'completed', 'rejected', 'processing', 'dispatched', 'partially_fulfilled']), validate],
  asyncHandler(supplierOrderAction),
);

export default router;
