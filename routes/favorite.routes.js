import express from 'express';
import { addFavorite, removeFavorite, getMyFavorites, getUserFavorites, checkFavorite } from '../controllers/favorite.controller.js';
import { auth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/roles.js';

const router = express.Router();

// Current user
router.get('/me', auth, getMyFavorites);
router.get('/me/check/:productId', auth, checkFavorite);
router.post('/', auth, addFavorite);
router.delete('/:productId', auth, removeFavorite);

// Admin only
router.get('/users/:userId', auth, requireAdmin, getUserFavorites);

export default router;
