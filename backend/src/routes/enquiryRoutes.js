import { Router } from 'express';
import { body } from 'express-validator';
import {
  cancelEnquiry,
  confirmEnquiryToOrder,
  createEnquiry,
  listReceivedEnquiries,
  listSentEnquiries,
  respondToEnquiry,
} from '../controllers/enquiryController.js';
import { PERMISSIONS } from '../config/permissions.js';
import { requireAuth, requireCompletedProfile, requireVerifiedAccount } from '../middleware/auth.js';
import { authorize } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, requireCompletedProfile);

router.post(
  '/',
  authorize(PERMISSIONS.ENQUIRY_CREATE),
  [
    body('productId').isString().notEmpty(),
    body('requestedQuantity').isInt({ min: 1 }),
    body('proposedPrice').optional({ nullable: true }).isFloat({ min: 0 }),
    body('message').optional().isString().trim().isLength({ max: 1000 }),
    validate,
  ],
  asyncHandler(createEnquiry),
);

router.get('/sent', authorize(PERMISSIONS.ENQUIRY_READ_OWN), asyncHandler(listSentEnquiries));
router.get('/received', authorize(PERMISSIONS.ENQUIRY_RESPOND_OWN), asyncHandler(listReceivedEnquiries));

router.patch(
  '/:id/respond',
  authorize(PERMISSIONS.ENQUIRY_RESPOND_OWN),
  requireVerifiedAccount,
  [
    body('action').isIn(['accept', 'reject', 'revise']),
    body('revisedPrice').optional().isFloat({ min: 0 }),
    body('revisedQuantity').optional().isInt({ min: 1 }),
    body('note').optional().isString().trim().isLength({ max: 1000 }),
    validate,
  ],
  asyncHandler(respondToEnquiry),
);

router.post('/:id/confirm', authorize(PERMISSIONS.ORDER_CREATE), asyncHandler(confirmEnquiryToOrder));
router.patch('/:id/cancel', authorize(PERMISSIONS.ENQUIRY_CREATE), asyncHandler(cancelEnquiry));

export default router;

