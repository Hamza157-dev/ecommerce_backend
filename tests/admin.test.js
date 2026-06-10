import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { connectDB, clearDB, disconnectDB } from './helpers/db.helpers.js';
import { createAdminUser, createRegularUser, createServiceProviderUser } from './helpers/auth.helpers.js';
import { createProduct, createOrder } from './helpers/seed.helpers.js';

const BASE = '/api/admin';

beforeAll(async () => { await connectDB(); });
afterAll(async () => { await disconnectDB(); });
beforeEach(async () => { await clearDB(); });

describe('GET /api/admin/stats', () => {
    it('returns 403 for regular user', async () => {
        const { accessToken } = await createRegularUser();
        const res = await request(app)
            .get(`${BASE}/stats`)
            .set('Authorization', `Bearer ${accessToken}`);
        expect(res.status).toBe(403);
    });

    it('returns 401 without auth', async () => {
        const res = await request(app).get(`${BASE}/stats`);
        expect(res.status).toBe(401);
    });

    it('returns stats object for admin with expected shape', async () => {
        const { accessToken } = await createAdminUser({ email: 'admin@stats.com' });
        await createRegularUser({ email: 'u1@stats.com' });
        await createServiceProviderUser({ email: 'sp1@stats.com' });

        const product = await createProduct({ salesCount: 10 });
        const { userId } = await createRegularUser({ email: 'buyer@stats.com' });
        await createOrder(userId, [{ productId: product._id, quantity: 1, priceAtPurchase: 50 }], { status: 'delivered' });
        await createOrder(userId, [{ productId: product._id, quantity: 2, priceAtPurchase: 50 }], { status: 'pending' });

        const res = await request(app)
            .get(`${BASE}/stats`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);

        // Verify the shape of the stats object
        expect(res.body).toHaveProperty('users');
        expect(res.body).toHaveProperty('orders');
        expect(res.body).toHaveProperty('products');

        // User counts should include the created users
        expect(res.body.users.total).toBeGreaterThanOrEqual(3);

        // Orders breakdown should exist
        expect(res.body.orders).toBeDefined();

        // Top products should be an array
        expect(Array.isArray(res.body.products.topSelling)).toBe(true);
    });
});
