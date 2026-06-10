import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { connectDB, clearDB, disconnectDB } from './helpers/db.helpers.js';
import { createAdminUser, createServiceProviderUser, createRegularUser } from './helpers/auth.helpers.js';
import { createProduct, createOrder } from './helpers/seed.helpers.js';
import { Product } from '../models/product.model.js';

const BASE = '/api/order';

beforeAll(async () => { await connectDB(); });
afterAll(async () => { await disconnectDB(); });
beforeEach(async () => { await clearDB(); });

describe('GET /api/order/me', () => {
    it('returns only the current user orders', async () => {
        const { accessToken, userId } = await createRegularUser({ email: 'user1@test.com' });
        const { userId: user2Id } = await createRegularUser({ email: 'user2@test.com' });
        const product = await createProduct();

        await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }]);
        await createOrder(user2Id, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }]);

        const res = await request(app)
            .get(`${BASE}/me`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.orders).toHaveLength(1);
        expect(res.body.orders[0].userId.toString()).toBe(userId);
    });

    it('returns 401 without auth', async () => {
        const res = await request(app).get(`${BASE}/me`);
        expect(res.status).toBe(401);
    });
});

describe('GET /api/order (admin only)', () => {
    it('returns all orders for admin', async () => {
        const { accessToken } = await createAdminUser();
        const { userId } = await createRegularUser();
        const product = await createProduct();

        await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 30 }]);
        await createOrder(userId, [{ productId: product._id, quantity: 2, priceAtPurchase: 30 }]);

        const res = await request(app)
            .get(BASE)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.orders.length).toBeGreaterThanOrEqual(2);
    });

    it('returns 403 for non-admin', async () => {
        const { accessToken } = await createRegularUser();

        const res = await request(app)
            .get(BASE)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(403);
    });
});

describe('GET /api/order/:orderId', () => {
    it('owner can access their own order', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct();
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }]);

        const res = await request(app)
            .get(`${BASE}/${order._id}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.id).toBe(order._id.toString());
    });

    it('other user cannot access the order', async () => {
        const { userId } = await createRegularUser({ email: 'owner@test.com' });
        const { accessToken: otherToken } = await createRegularUser({ email: 'other@test.com' });
        const product = await createProduct();
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }]);

        const res = await request(app)
            .get(`${BASE}/${order._id}`)
            .set('Authorization', `Bearer ${otherToken}`);

        expect(res.status).toBe(403);
    });

    it('admin can access any order', async () => {
        const { userId } = await createRegularUser();
        const { accessToken: adminToken } = await createAdminUser();
        const product = await createProduct();
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }]);

        const res = await request(app)
            .get(`${BASE}/${order._id}`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
    });

    it('returns 404 for non-existent order', async () => {
        const { accessToken } = await createAdminUser();
        const fakeId = '507f1f77bcf86cd799439011';

        const res = await request(app)
            .get(`${BASE}/${fakeId}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(404);
    });
});

describe('POST /api/order/me/:orderId/cancel', () => {
    it('user can cancel a pending order', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct({ stock: 10 });
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'pending' });

        const res = await request(app)
            .post(`${BASE}/me/${order._id}/cancel`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('cancelled');
    });

    it('user cannot cancel a shipped order', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct();
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'shipped' });

        const res = await request(app)
            .post(`${BASE}/me/${order._id}/cancel`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/shipped|delivered/i);
    });

    it('user cannot cancel another user order', async () => {
        const { userId: ownerId } = await createRegularUser({ email: 'owner@test.com' });
        const { accessToken: otherToken } = await createRegularUser({ email: 'other@test.com' });
        const product = await createProduct();
        const order = await createOrder(ownerId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }]);

        const res = await request(app)
            .post(`${BASE}/me/${order._id}/cancel`)
            .set('Authorization', `Bearer ${otherToken}`);

        expect(res.status).toBe(403);
    });

    it('cancelling a paid order restores product stock', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct({ stock: 5 });
        const order = await createOrder(
            userId,
            [{ productId: product._id, quantity: 2, priceAtPurchase: 50 }],
            { status: 'paid' }
        );

        await request(app)
            .post(`${BASE}/me/${order._id}/cancel`)
            .set('Authorization', `Bearer ${accessToken}`);

        const updatedProduct = await Product.findById(product._id);
        expect(updatedProduct.stock).toBe(7); // 5 original + 2 restored
    });
});

describe('PUT /api/order/:orderId (admin/service_provider)', () => {
    it('admin can update order status', async () => {
        const { userId } = await createRegularUser();
        const { accessToken: adminToken } = await createAdminUser();
        const product = await createProduct();
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'paid' });

        const res = await request(app)
            .put(`${BASE}/${order._id}`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'shipped', trackingNumber: 'TRACK123' });

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('shipped');
        expect(res.body.trackingNumber).toBe('TRACK123');
    });

    it('delivering an order increments product salesCount', async () => {
        const { userId } = await createRegularUser();
        const { accessToken: adminToken } = await createAdminUser();
        const product = await createProduct({ salesCount: 0 });
        const order = await createOrder(
            userId,
            [{ productId: product._id, quantity: 3, priceAtPurchase: 50 }],
            { status: 'shipped' }
        );

        await request(app)
            .put(`${BASE}/${order._id}`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'delivered' });

        const updatedProduct = await Product.findById(product._id);
        expect(updatedProduct.salesCount).toBe(3);
    });

    it('returns 403 for regular user', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct();
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }]);

        const res = await request(app)
            .put(`${BASE}/${order._id}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ status: 'shipped' });

        expect(res.status).toBe(403);
    });
});

describe('GET /api/order/:orderId/invoice', () => {
    it('returns PDF buffer for delivered order', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct({ name: 'Invoice Product' });
        const order = await createOrder(
            userId,
            [{ productId: product._id, quantity: 1, priceAtPurchase: 99, name: 'Invoice Product' }],
            { status: 'delivered' }
        );

        const res = await request(app)
            .get(`${BASE}/${order._id}/invoice`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toMatch(/pdf/i);
    });

    it('returns 400 for non-delivered order', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct();
        const order = await createOrder(
            userId,
            [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }],
            { status: 'pending' }
        );

        const res = await request(app)
            .get(`${BASE}/${order._id}/invoice`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(400);
    });
});
