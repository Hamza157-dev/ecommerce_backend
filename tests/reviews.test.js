import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { connectDB, clearDB, disconnectDB } from './helpers/db.helpers.js';
import { createAdminUser, createRegularUser } from './helpers/auth.helpers.js';
import { createProduct, createOrder } from './helpers/seed.helpers.js';
import { Product } from '../models/product.model.js';

const BASE = '/api/review';

beforeAll(async () => { await connectDB(); });
afterAll(async () => { await disconnectDB(); });
beforeEach(async () => { await clearDB(); });

describe('POST /api/review', () => {
    it('creates review for a delivered order and updates product rating', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct({ rating: 0 });
        const order = await createOrder(
            userId,
            [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }],
            { status: 'delivered' }
        );

        const res = await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                productId: product._id,
                orderId: order._id,
                rating: 4,
                comment: 'Great product!',
            });

        expect(res.status).toBe(201);
        expect(res.body.rating).toBe(4);
        expect(res.body.comment).toBe('Great product!');

        const updatedProduct = await Product.findById(product._id);
        expect(updatedProduct.rating).toBe(4);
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
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, orderId: order._id, rating: 4 });

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/delivered/i);
    });

    it('returns 400 if product is not in the order', async () => {
        const { accessToken, userId } = await createRegularUser();
        const productInOrder = await createProduct();
        const anotherProduct = await createProduct({ name: 'Different Product' });
        const order = await createOrder(
            userId,
            [{ productId: productInOrder._id, quantity: 1, priceAtPurchase: 50 }],
            { status: 'delivered' }
        );

        const res = await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: anotherProduct._id, orderId: order._id, rating: 4 });

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/not part/i);
    });

    it('returns 400 for duplicate review on same product', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct();
        const order = await createOrder(
            userId,
            [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }],
            { status: 'delivered' }
        );

        await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, orderId: order._id, rating: 5 });

        const res = await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, orderId: order._id, rating: 3 });

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/already reviewed/i);
    });

    it('product rating is average of multiple reviews', async () => {
        const { accessToken: token1, userId: user1Id } = await createRegularUser({ email: 'r1@test.com' });
        const { accessToken: token2, userId: user2Id } = await createRegularUser({ email: 'r2@test.com' });
        const product = await createProduct({ rating: 0 });

        const order1 = await createOrder(user1Id, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'delivered' });
        const order2 = await createOrder(user2Id, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'delivered' });

        await request(app).post(BASE).set('Authorization', `Bearer ${token1}`)
            .send({ productId: product._id, orderId: order1._id, rating: 4 });
        await request(app).post(BASE).set('Authorization', `Bearer ${token2}`)
            .send({ productId: product._id, orderId: order2._id, rating: 2 });

        const updatedProduct = await Product.findById(product._id);
        expect(updatedProduct.rating).toBe(3); // (4+2)/2 = 3
    });
});

describe('PUT /api/review/:reviewId', () => {
    it('user can update their own review and product rating recalculates', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct({ rating: 0 });
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'delivered' });

        const createRes = await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, orderId: order._id, rating: 3 });
        const reviewId = createRes.body.id;

        const res = await request(app)
            .put(`${BASE}/${reviewId}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ rating: 5, comment: 'Updated opinion!' });

        expect(res.status).toBe(200);
        expect(res.body.rating).toBe(5);

        const updatedProduct = await Product.findById(product._id);
        expect(updatedProduct.rating).toBe(5);
    });

    it("user cannot update another user's review", async () => {
        const { accessToken: token1, userId: user1Id } = await createRegularUser({ email: 'u1@test.com' });
        const { accessToken: token2 } = await createRegularUser({ email: 'u2@test.com' });
        const product = await createProduct();
        const order = await createOrder(user1Id, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'delivered' });

        const createRes = await request(app)
            .post(BASE).set('Authorization', `Bearer ${token1}`)
            .send({ productId: product._id, orderId: order._id, rating: 4 });
        const reviewId = createRes.body.id;

        const res = await request(app)
            .put(`${BASE}/${reviewId}`)
            .set('Authorization', `Bearer ${token2}`)
            .send({ rating: 1 });

        expect(res.status).toBe(403);
    });
});

describe('DELETE /api/review/:reviewId', () => {
    it('deletes own review and product rating recalculates to 0', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct({ rating: 0 });
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'delivered' });

        const createRes = await request(app)
            .post(BASE).set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, orderId: order._id, rating: 5 });
        const reviewId = createRes.body.id;

        const res = await request(app)
            .delete(`${BASE}/${reviewId}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);

        const updatedProduct = await Product.findById(product._id);
        expect(updatedProduct.rating).toBe(0);
    });
});

describe('GET /api/review/products/:productId (public)', () => {
    it('returns paginated reviews for a product', async () => {
        const { accessToken, userId } = await createRegularUser({ email: 'reviewer@test.com' });
        const product = await createProduct();
        const order = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'delivered' });

        await request(app).post(BASE).set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, orderId: order._id, rating: 4 });

        const res = await request(app).get(`${BASE}/products/${product._id}`);
        expect(res.status).toBe(200);
        expect(res.body.reviews).toBeDefined();
        expect(res.body.pagination).toBeDefined();
        expect(res.body.pagination.total).toBeGreaterThanOrEqual(1);
    });

    it('returns 404 for non-existent product', async () => {
        const fakeId = '507f1f77bcf86cd799439011';
        const res = await request(app).get(`${BASE}/products/${fakeId}`);
        expect(res.status).toBe(404);
    });
});

describe('GET /api/review/me', () => {
    it('returns only the current user reviews', async () => {
        const { accessToken, userId } = await createRegularUser({ email: 'myrev@test.com' });
        const { accessToken: otherToken, userId: otherId } = await createRegularUser({ email: 'otherrev@test.com' });
        const product = await createProduct();

        const order1 = await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'delivered' });
        const order2 = await createOrder(otherId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'delivered' });

        await request(app).post(BASE).set('Authorization', `Bearer ${otherToken}`)
            .send({ productId: product._id, orderId: order2._id, rating: 2 });

        await request(app).post(BASE).set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, orderId: order1._id, rating: 5 });

        const res = await request(app).get(`${BASE}/me`).set('Authorization', `Bearer ${accessToken}`);
        expect(res.status).toBe(200);
        expect(res.body.reviews).toHaveLength(1);
        expect(res.body.reviews[0].rating).toBe(5);
    });
});

describe('GET /api/review/users/:userId (admin only)', () => {
    it('returns 403 for non-admin', async () => {
        const { accessToken, userId } = await createRegularUser();
        const res = await request(app)
            .get(`${BASE}/users/${userId}`)
            .set('Authorization', `Bearer ${accessToken}`);
        expect(res.status).toBe(403);
    });

    it('admin can get reviews for any user', async () => {
        const { accessToken: adminToken } = await createAdminUser();
        const { userId } = await createRegularUser();
        const res = await request(app)
            .get(`${BASE}/users/${userId}`)
            .set('Authorization', `Bearer ${adminToken}`);
        expect(res.status).toBe(200);
    });
});
