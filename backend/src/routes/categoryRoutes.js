import { Router } from 'express';
import { listCategories } from '../controllers/moderationController.js';
import { optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.get('/', optionalAuth, asyncHandler(listCategories));

export default router;

