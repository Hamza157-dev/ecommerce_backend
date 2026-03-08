import express from 'express';
import { auth } from '../middleware/auth.js';
import { getCart, addToCart, updateCartItem, removeItemFromCart, checkoutCartToOrder } from '../controllers/cart.controller.js';

const router = express.Router();

router.get('/', auth, getCart);
router.post('/items', auth, addToCart);
router.put('/items/:productId', auth, updateCartItem);
router.delete('/items/:productId', auth, removeItemFromCart);
router.post('/checkout', auth, checkoutCartToOrder);

export default router;
