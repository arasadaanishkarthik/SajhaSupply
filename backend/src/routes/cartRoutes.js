import { Router } from 'express';
import { body } from 'express-validator';
import { addItem, getCart, removeItem, updateItem } from '../controllers/cartController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth);
router.get('/', asyncHandler(getCart));
router.post('/items', [body('productId').isString().notEmpty(), body('quantity').isInt({ min: 1, max: 100000 }).toInt(), validate], asyncHandler(addItem));
router.patch('/items/:id', [body('quantity').isInt({ min: 1, max: 100000 }).toInt(), validate], asyncHandler(updateItem));
router.delete('/items/:id', asyncHandler(removeItem));
export default router;
