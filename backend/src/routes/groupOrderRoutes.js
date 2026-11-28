import { Router } from 'express';
import { body } from 'express-validator';
import {
  cancelGroupOrder,
  createGroupOrder,
  getGroupOrder,
  joinGroupOrder,
  listGroupOrders,
  supplierGroupAction,
  withdrawFromGroupOrder,
} from '../controllers/groupOrderController.js';
import { optionalAuth, requireAuth, requireVerifiedAccount, requireVerifiedEmail } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/', optionalAuth, asyncHandler(listGroupOrders));
router.get('/:id', optionalAuth, asyncHandler(getGroupOrder));

router.post(
  '/',
  requireAuth,
  requireRole('shopkeeper', 'admin'),
  requireVerifiedEmail,
  [
    body('productId').isString().notEmpty(),
    body('targetQty').isInt({ min: 1, max: 1000000 }).toInt(),
    body('initialQty').isInt({ min: 1, max: 1000000 }).toInt(),
    body('deadline').notEmpty(),
    body('deliveryMode').optional().isIn(['collection_point', 'individual']),
    validate,
  ],
  asyncHandler(createGroupOrder),
);

router.post(
  '/:id/join',
  requireAuth,
  requireRole('shopkeeper', 'admin'),
  requireVerifiedEmail,
  [body('quantity').isInt({ min: 1, max: 1000000 }).toInt(), validate],
  asyncHandler(joinGroupOrder),
);

router.post('/:id/withdraw', requireAuth, requireRole('shopkeeper'), asyncHandler(withdrawFromGroupOrder));
router.post('/:id/cancel', requireAuth, requireRole('shopkeeper', 'admin'), asyncHandler(cancelGroupOrder));

router.post(
  '/:id/supplier-action',
  requireAuth,
  requireRole('supplier', 'admin'),
  requireVerifiedAccount,
  [body('action').isIn(['accept', 'reject', 'processing']), validate],
  asyncHandler(supplierGroupAction),
);

export default router;
