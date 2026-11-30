import { Router } from 'express';
import { body } from 'express-validator';
import {
  createCollectiveRequest,
  getCollectiveRequest,
  listCollectiveRequests,
  submitContribution,
  updateContribution,
} from '../controllers/collectiveController.js';
import { PERMISSIONS } from '../config/permissions.js';
import { optionalAuth, requireAuth, requireCompletedProfile, requireVerifiedAccount } from '../middleware/auth.js';
import { authorize } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/', optionalAuth, asyncHandler(listCollectiveRequests));
router.get('/:id', optionalAuth, asyncHandler(getCollectiveRequest));

router.post(
  '/',
  requireAuth,
  requireCompletedProfile,
  authorize(PERMISSIONS.COLLECTIVE_CREATE),
  [
    body('productName').trim().notEmpty().isLength({ max: 140 }),
    body('requiredQuantity').isInt({ min: 1 }),
    body('unit').optional().isString().trim().isLength({ max: 30 }),
    body('preferredPrice').optional().isFloat({ min: 0 }),
    validate,
  ],
  asyncHandler(createCollectiveRequest),
);

router.post(
  '/:id/contributions',
  requireAuth,
  requireCompletedProfile,
  authorize(PERMISSIONS.COLLECTIVE_CONTRIBUTE),
  requireVerifiedAccount,
  [
    body('offeredQuantity').isInt({ min: 1 }),
    body('pricePerUnit').isFloat({ min: 0 }),
    body('unit').optional().isString().trim().isLength({ max: 30 }),
    body('note').optional().isString().trim().isLength({ max: 500 }),
    validate,
  ],
  asyncHandler(submitContribution),
);

router.patch(
  '/contributions/:id',
  requireAuth,
  requireCompletedProfile,
  authorize(PERMISSIONS.COLLECTIVE_MANAGE),
  [
    body('status').isIn(['confirmed', 'rejected', 'preparing', 'ready_for_pickup', 'fulfilled', 'withdrawn']),
    body('confirmedQuantity').optional().isInt({ min: 1 }),
    validate,
  ],
  asyncHandler(updateContribution),
);

export default router;

