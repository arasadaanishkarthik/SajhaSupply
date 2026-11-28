import { Router } from 'express';
import { query } from 'express-validator';
import { getProduct, listProducts } from '../controllers/productController.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.get('/', [query('search').optional().isString().isLength({ max: 100 }), query('sort').optional().isIn(['price-asc', 'price-desc', 'rating', 'default']), validate], asyncHandler(listProducts));
router.get('/:id', asyncHandler(getProduct));
export default router;
