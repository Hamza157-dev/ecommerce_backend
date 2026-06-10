import { jest, describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import { connectDB, clearDB, disconnectDB } from './helpers/db.helpers.js';
import { createAdminUser, createRegularUser } from './helpers/auth.helpers.js';
import { createProduct, createOrder, createPayment } from './helpers/seed.helpers.js';

// ── Mock Stripe BEFORE any dynamic import that pulls in config/stripe.js ──────
const mockPaymentIntentCreate = jest.fn();
const mockRefundCreate = jest.fn();
const mockWebhooksConstructEvent = jest.fn();

const mockStripeInstance = {
    paymentIntents: { create: mockPaymentIntentCreate },
    refunds: { create: mockRefundCreate },
    webhooks: { constructEvent: mockWebhooksConstructEvent },
};

jest.unstable_mockModule('stripe', () => ({
    default: jest.fn().mockReturnValue(mockStripeInstance),
}));

// Dynamic import AFTER mock registration
const { default: app } = await import('../app.js');

const BASE = '/api/payment';

beforeAll(async () => { await connectDB(); });
afterAll(async () => { await disconnectDB(); });
beforeEach(async () => {
    await clearDB();
    // Reset mocks between tests
    mockPaymentIntentCreate.mockReset();
    mockRefundCreate.mockReset();
    mockWebhooksConstructEvent.mockReset();
});

describe('POST /api/payment/intents', () => {
    it('creates a payment intent for a pending order and returns clientSecret', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct({ price: 50, stock: 5 });
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'pending' });

        mockPaymentIntentCreate.mockResolvedValue({
            id: 'pi_test_123',
            client_secret: 'pi_test_123_secret',
        });

        const res = await request(app)
            .post(`${BASE}/intents`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ orderId: order._id.toString() });

        expect(res.status).toBe(201);
        expect(res.body.clientSecret).toBe('pi_test_123_secret');
        expect(res.body.paymentId).toBeTruthy();
        expect(res.body.amount).toBe(5000); // $50 * 100 cents
        expect(mockPaymentIntentCreate).toHaveBeenCalledTimes(1);
    });

    it('returns 400 for an already-paid order', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct({ price: 50, stock: 5 });
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'paid' });

        const res = await request(app)
            .post(`${BASE}/intents`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ orderId: order._id.toString() });

        expect(res.status).toBe(400);
        expect(mockPaymentIntentCreate).not.toHaveBeenCalled();
    });

    it('returns 403 if user does not own the order', async () => {
        const { userId: ownerId } = await createRegularUser({ email: 'owner@pay.com' });
        const { accessToken: otherToken } = await createRegularUser({ email: 'other@pay.com' });
        const product = await createProduct({ price: 50, stock: 5 });
        const order = await createOrder(ownerId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'pending' });

        const res = await request(app)
            .post(`${BASE}/intents`)
            .set('Authorization', `Bearer ${otherToken}`)
            .send({ orderId: order._id.toString() });

        expect(res.status).toBe(403);
        expect(mockPaymentIntentCreate).not.toHaveBeenCalled();
    });

    it('returns 401 without auth', async () => {
        const res = await request(app).post(`${BASE}/intents`).send({ orderId: '507f1f77bcf86cd799439011' });
        expect(res.status).toBe(401);
    });
});

describe('POST /api/payments/webhook', () => {
    it('payment_intent.succeeded → updates order status to paid', async () => {
        const { userId } = await createRegularUser();
        const product = await createProduct({ price: 50, stock: 5 });
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'pending' });

        const payment = await createPayment(userId, order._id, {
            stripePaymentIntentId: 'pi_test_webhook',
            amount: 5000,
            status: 'pending',
        });

        const fakeEvent = {
            type: 'payment_intent.succeeded',
            data: { object: { id: 'pi_test_webhook' } },
        };
        mockWebhooksConstructEvent.mockReturnValue(fakeEvent);

        const res = await request(app)
            .post('/api/payments/webhook')
            .set('stripe-signature', 'fake_sig')
            .set('Content-Type', 'application/json')
            .send(Buffer.from(JSON.stringify(fakeEvent)));

        expect(res.status).toBe(200);
        expect(res.body.type).toBe('payment_intent.succeeded');

        const { Order } = await import('../models/order.model.js');
        const updatedOrder = await Order.findById(order._id);
        expect(updatedOrder.status).toBe('paid');
    });

    it('payment_intent.payment_failed → updates payment status to failed', async () => {
        const { userId } = await createRegularUser();
        const product = await createProduct({ price: 50, stock: 5 });
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'pending' });

        const payment = await createPayment(userId, order._id, {
            stripePaymentIntentId: 'pi_test_failed',
            amount: 5000,
            status: 'pending',
        });

        const fakeEvent = {
            type: 'payment_intent.payment_failed',
            data: { object: { id: 'pi_test_failed' } },
        };
        mockWebhooksConstructEvent.mockReturnValue(fakeEvent);

        await request(app)
            .post('/api/payments/webhook')
            .set('stripe-signature', 'fake_sig')
            .set('Content-Type', 'application/json')
            .send(Buffer.from(JSON.stringify(fakeEvent)));

        const { Payment } = await import('../models/payment.model.js');
        const updatedPayment = await Payment.findById(payment._id);
        expect(updatedPayment.status).toBe('failed');
    });

    it('returns 400 when signature is missing', async () => {
        const res = await request(app)
            .post('/api/payments/webhook')
            .set('Content-Type', 'application/json')
            .send(Buffer.from('{}'));

        expect(res.status).toBe(400);
    });
});

describe('POST /api/payment/:paymentId/refund (admin only)', () => {
    it('returns 403 for non-admin', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct({ price: 50, stock: 5 });
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }]);
        const payment = await createPayment(userId, order._id, { stripePaymentIntentId: 'pi_test', amount: 5000, status: 'succeeded' });

        const res = await request(app)
            .post(`${BASE}/${payment._id}/refund`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({});

        expect(res.status).toBe(403);
    });

    it('admin can refund a succeeded payment', async () => {
        const { accessToken: adminToken } = await createAdminUser();
        const { userId } = await createRegularUser();
        const product = await createProduct({ price: 50, stock: 5 });
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }]);
        const payment = await createPayment(userId, order._id, {
            stripePaymentIntentId: 'pi_refund_test',
            amount: 5000,
            status: 'succeeded',
        });

        mockRefundCreate.mockResolvedValue({ id: 're_test' });

        const res = await request(app)
            .post(`${BASE}/${payment._id}/refund`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({});

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('refunded');
        expect(mockRefundCreate).toHaveBeenCalledTimes(1);
    });
});
