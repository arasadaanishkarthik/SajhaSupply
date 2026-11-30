import { Router } from 'express';
import { body } from 'express-validator';
import { addFavourite, listFavourites, removeFavourite } from '../controllers/favouriteController.js';
import { requireAuth, requireCompletedProfile } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth, requireCompletedProfile);

router.get('/', asyncHandler(listFavourites));
router.post(
  '/',
  [
    body('targetType').isIn(['product', 'producer']),
    body('targetId').isString().notEmpty(),
    validate,
  ],
  asyncHandler(addFavourite),
);
router.delete('/:targetType/:targetId', asyncHandler(removeFavourite));

export default router;

