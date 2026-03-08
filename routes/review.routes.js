import express from 'express';
import { auth } from '../middleware/auth.js';
import {
  createReview,
  getReviewsForProduct,
  getReviewsForUser,
  updateReview,
  deleteReview,
  getMyReviews,
} from '../controllers/review.controller.js';
import { requireAdmin } from '../middleware/roles.js';

const router = express.Router();

// Public
router.get('/products/:productId', getReviewsForProduct);

// Current user
router.get('/me', auth, getMyReviews);
router.post('/', auth, createReview);
router.put('/:reviewId', auth, updateReview);
router.delete('/:reviewId', auth, deleteReview);

// Admin only
router.get('/users/:userId', auth, requireAdmin, getReviewsForUser);

export default router;
