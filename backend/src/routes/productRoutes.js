import { Router } from 'express';
import { body, query } from 'express-validator';
import {
  createProduct,
  deleteProduct,
  getProducerDetails,
  getProduct,
  listProductReviews,
  listProducts,
  listSupplierProfiles,
  updateProduct,
  updateProductAvailability,
  uploadProductImage,
  upsertProductReview,
} from '../controllers/productController.js';
import { optionalAuth, requireAuth, requireCompletedProfile, requireVerifiedAccount } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';
import { imageUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get(
  '/',
  optionalAuth,
  [
    query('search').optional().isString().isLength({ max: 100 }),
    query('sort').optional().isIn(['price-asc', 'price-desc', 'rating', 'newest', 'default']),
    query('page').optional().isInt({ min: 1, max: 10000 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('minPrice').optional().isFloat({ min: 0 }),
    query('maxPrice').optional().isFloat({ min: 0 }),
    query('minRating').optional().isFloat({ min: 0, max: 5 }),
    validate,
  ],
  asyncHandler(listProducts),
);

router.get('/suppliers', optionalAuth, asyncHandler(listSupplierProfiles));
router.get('/suppliers/:id', optionalAuth, asyncHandler(getProducerDetails));

router.post(
  '/upload-image',
  requireAuth,
  requireRole('supplier', 'admin'),
  requireVerifiedAccount,
  imageUpload.single('image'),
  asyncHandler(uploadProductImage),
);

router.post(
  '/',
  requireAuth,
  requireRole('supplier', 'admin'),
  requireVerifiedAccount,
  [
    body('name').trim().notEmpty().isLength({ max: 140 }),
    body('category').trim().notEmpty(),
    body('price').isFloat({ min: 0 }),
    body('wholesalePrice').isFloat({ min: 0 }),
    body('minimumOrderQuantity').optional().isInt({ min: 1 }),
    body('availableStock').optional().isInt({ min: 0 }),
    validate,
  ],
  asyncHandler(createProduct),
);

router.patch('/:id', requireAuth, requireRole('supplier', 'admin'), requireVerifiedAccount, asyncHandler(updateProduct));
router.patch(
  '/:id/availability',
  requireAuth,
  requireRole('supplier', 'admin'),
  requireVerifiedAccount,
  [
    body('isAvailable').optional().isBoolean(),
    body('availableStock').optional().isInt({ min: 0 }),
    body('availabilityStatus').optional().isIn(['in_stock', 'low_stock', 'out_of_stock']),
    validate,
  ],
  asyncHandler(updateProductAvailability),
);
router.delete('/:id', requireAuth, requireRole('supplier', 'admin'), requireVerifiedAccount, asyncHandler(deleteProduct));

router.get('/:id/reviews', optionalAuth, asyncHandler(listProductReviews));
router.post(
  '/:id/reviews',
  requireAuth,
  requireCompletedProfile,
  requireRole('shopkeeper', 'admin'),
  [body('rating').isInt({ min: 1, max: 5 }), body('comment').optional().isString().isLength({ max: 1000 }), validate],
  asyncHandler(upsertProductReview),
);

router.get('/:id', optionalAuth, asyncHandler(getProduct));

export default router;
