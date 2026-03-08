import express from 'express';
import {
  getAllOrders,
  getOrderById,
  updateOrder,
  deleteOrder,
  createOrder,
  getMyOrders,
  getProviderOrders,
  cancelMyOrder,
  getOrderInvoice,
} from '../controllers/order.controller.js';
import { auth } from '../middleware/auth.js';
import { requireAdmin, requireAdminServiceProvider } from '../middleware/roles.js';

const router = express.Router();

// Admin only
router.get('/', auth, requireAdmin, getAllOrders);
router.delete('/:orderId', auth, requireAdmin, deleteOrder);

// Customer
router.get('/me', auth, getMyOrders);
router.post('/', auth, createOrder);
router.post('/me/:orderId/cancel', auth, cancelMyOrder);

// Admin or service provider (must be before /:orderId)
router.get('/provider/orders', auth, requireAdminServiceProvider, getProviderOrders);

// Invoice for delivered order (before /:orderId so "invoice" is not used as orderId)
router.get('/:orderId/invoice', auth, getOrderInvoice);

// Single order (last so :orderId does not match "me" or "provider")
router.get('/:orderId', auth, getOrderById);
router.put('/:orderId', auth, requireAdminServiceProvider, updateOrder);

export default router;
