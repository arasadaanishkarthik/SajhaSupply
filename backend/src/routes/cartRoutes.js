import { Router } from 'express';
import { body } from 'express-validator';
import { addItem, clearCart, getCart, removeItem, updateItem, validateCart } from '../controllers/cartController.js';
import { requireAuth, requireCompletedProfile } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, requireCompletedProfile);
router.get('/', asyncHandler(getCart));
router.post('/validate', asyncHandler(validateCart));
router.post('/items', [body('productId').isString().notEmpty(), body('quantity').isInt({ min: 1, max: 100000 }).toInt(), validate], asyncHandler(addItem));
router.patch('/items/:id', [body('quantity').isInt({ min: 1, max: 100000 }).toInt(), validate], asyncHandler(updateItem));
router.delete('/items/:id', asyncHandler(removeItem));
router.delete('/', asyncHandler(clearCart));
export default router;
