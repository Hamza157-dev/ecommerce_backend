import express from 'express';
import { auth } from '../middleware/auth.js';
import admin from '../middleware/admin.js';
import { createPaymentIntent, refundPayment } from '../controllers/payment.controller.js';

const router = express.Router();

router.post('/intents', auth, createPaymentIntent);
router.post('/:paymentId/refund', auth, admin, refundPayment);

export default router;
