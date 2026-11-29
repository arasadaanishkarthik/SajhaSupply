import { Router } from 'express';
import { body } from 'express-validator';
import { createDispute, getDispute, listDisputes } from '../controllers/disputeController.js';
import { requireAuth, requireCompletedProfile } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, requireCompletedProfile);

router.get('/', asyncHandler(listDisputes));
router.get('/:id', asyncHandler(getDispute));
router.post(
  '/',
  [
    body('subject').trim().notEmpty().isLength({ max: 160 }),
    body('description').trim().notEmpty().isLength({ max: 2000 }),
    validate,
  ],
  asyncHandler(createDispute),
);

export default router;
