import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { connectDB, clearDB, disconnectDB } from './helpers/db.helpers.js';
import { createAdminUser, createRegularUser } from './helpers/auth.helpers.js';
import { createProduct } from './helpers/seed.helpers.js';
import { Product } from '../models/product.model.js';

const BASE = '/api/favorite';

beforeAll(async () => { await connectDB(); });
afterAll(async () => { await disconnectDB(); });
beforeEach(async () => { await clearDB(); });

describe('POST /api/favorite', () => {
    it('adds a product to favorites and increments favoriteCount', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct({ favoriteCount: 0 });

        const res = await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id });

        expect(res.status).toBe(201);

        const updatedProduct = await Product.findById(product._id);
        expect(updatedProduct.favoriteCount).toBe(1);
    });

    it('returns error when favoriting the same product twice', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct();

        await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id });

        const res = await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id });

        expect(res.status).toBeGreaterThanOrEqual(400);
    });

    it('returns 401 without auth', async () => {
        const product = await createProduct();
        const res = await request(app).post(BASE).send({ productId: product._id });
        expect(res.status).toBe(401);
    });
});

describe('DELETE /api/favorite/:productId', () => {
    it('removes favorite and decrements favoriteCount', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct({ favoriteCount: 0 });

        await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id });

        const res = await request(app)
            .delete(`${BASE}/${product._id}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);

        const updatedProduct = await Product.findById(product._id);
        expect(updatedProduct.favoriteCount).toBe(0);
    });

    it('returns 404 when removing a product that was not favorited', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct();

        const res = await request(app)
            .delete(`${BASE}/${product._id}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(404);
    });
});

describe('GET /api/favorite/me', () => {
    it('returns the current user favorites', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct();

        await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id });

        const res = await request(app)
            .get(`${BASE}/me`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.productIds)).toBe(true);
        expect(res.body.productIds.length).toBe(1);
    });

    it('returns empty array when user has no favorites', async () => {
        const { accessToken } = await createRegularUser();
        const res = await request(app).get(`${BASE}/me`).set('Authorization', `Bearer ${accessToken}`);
        expect(res.status).toBe(200);
        expect(res.body.productIds).toEqual([]);
    });
});

describe('GET /api/favorite/me/check/:productId', () => {
    it('returns isFavorited=true for a favorited product', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct();

        await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id });

        const res = await request(app)
            .get(`${BASE}/me/check/${product._id}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.isFavorited).toBe(true);
    });

    it('returns isFavorited=false for a non-favorited product', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct();

        const res = await request(app)
            .get(`${BASE}/me/check/${product._id}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.isFavorited).toBe(false);
    });
});

describe('GET /api/favorite/users/:userId (admin only)', () => {
    it('returns 403 for regular user', async () => {
        const { accessToken, userId } = await createRegularUser();

        const res = await request(app)
            .get(`${BASE}/users/${userId}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(403);
    });

    it('admin can view any user favorites', async () => {
        const { accessToken: adminToken } = await createAdminUser();
        const { userId } = await createRegularUser();

        const res = await request(app)
            .get(`${BASE}/users/${userId}`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.productIds)).toBe(true);
    });
});
