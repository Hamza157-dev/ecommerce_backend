import express from 'express';
import { createProduct, getAllProduct, getProductById, updateProduct, deleteProduct, getMyProducts } from '../controllers/product.controller.js';
import { auth } from '../middleware/auth.js';
import { requireAdminServiceProvider } from '../middleware/roles.js';

const router = express.Router();

// Public
router.get('/', getAllProduct);
router.get('/me/list', auth, requireAdminServiceProvider, getMyProducts);
router.get('/:productId', getProductById);

// Auth: admin or service_provider
router.post('/', auth, requireAdminServiceProvider, createProduct);
router.put('/:productId', auth, requireAdminServiceProvider, updateProduct);
router.delete('/:productId', auth, requireAdminServiceProvider, deleteProduct);

export default router;
