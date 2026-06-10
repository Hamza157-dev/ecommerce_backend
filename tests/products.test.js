import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { connectDB, clearDB, disconnectDB } from './helpers/db.helpers.js';
import { createAdminUser, createServiceProviderUser, createRegularUser } from './helpers/auth.helpers.js';
import { createProduct } from './helpers/seed.helpers.js';
import { Product } from '../models/product.model.js';

const BASE = '/api/products';

beforeAll(async () => { await connectDB(); });
afterAll(async () => { await disconnectDB(); });
beforeEach(async () => { await clearDB(); });

describe('GET /api/products (public)', () => {
    it('returns only active products', async () => {
        await createProduct({ name: 'Active Product', isActive: true });
        await createProduct({ name: 'Inactive Product', isActive: false });

        const res = await request(app).get(BASE);
        expect(res.status).toBe(200);
        const names = res.body.map((p) => p.name);
        expect(names).toContain('Active Product');
        expect(names).not.toContain('Inactive Product');
    });

    it('returns empty array when no products', async () => {
        const res = await request(app).get(BASE);
        expect(res.status).toBe(200);
        expect(res.body).toEqual([]);
    });

    it('does not require auth', async () => {
        const res = await request(app).get(BASE);
        expect(res.status).not.toBe(401);
    });
});

describe('GET /api/products/:productId (public)', () => {
    it('returns product by id', async () => {
        const product = await createProduct({ name: 'Specific Product' });

        const res = await request(app).get(`${BASE}/${product._id}`);
        expect(res.status).toBe(200);
        expect(res.body.name).toBe('Specific Product');
        expect(res.body.password).toBeUndefined();
    });

    it('returns 404 for non-existent product', async () => {
        const fakeId = '507f1f77bcf86cd799439011';
        const res = await request(app).get(`${BASE}/${fakeId}`);
        expect(res.status).toBe(404);
    });

    it('returns 404 for inactive product', async () => {
        const product = await createProduct({ isActive: false });
        const res = await request(app).get(`${BASE}/${product._id}`);
        expect(res.status).toBe(404);
    });
});

describe('POST /api/products (admin/service_provider only)', () => {
    it('returns 401 without auth token', async () => {
        const res = await request(app).post(BASE).send({
            name: 'New Product', price: 10, color: 'blue',
            description: 'desc', category: 'cat', stock: 10, brand: 'brand',
        });
        expect(res.status).toBe(401);
    });

    it('returns 403 for regular user', async () => {
        const { accessToken } = await createRegularUser();

        const res = await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                name: 'New Product', price: 10, color: 'blue',
                description: 'Test description', category: 'electronics', stock: 10, brand: 'TestBrand',
            });
        expect(res.status).toBe(403);
    });

    it('admin can create product', async () => {
        const { accessToken } = await createAdminUser();

        const res = await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                name: 'Admin Product', price: 99.99, color: 'black',
                description: 'A great product for testing', category: 'electronics',
                stock: 50, brand: 'BrandX',
                size: ['S', 'M'], image: ['https://example.com/img.jpg'],
            });

        expect(res.status).toBe(201);
        expect(res.body.name).toBe('Admin Product');
        expect(res.body.price).toBe(99.99);
    });

    it('service_provider can create product and owner is set to their id', async () => {
        const { accessToken, userId } = await createServiceProviderUser();

        const res = await request(app)
            .post(BASE)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                name: 'Provider Product', price: 25, color: 'green',
                description: 'A product from a service provider', category: 'clothing',
                stock: 30, brand: 'ProviderBrand',
                size: ['S', 'M'], image: ['https://example.com/img.jpg'],
            });

        expect(res.status).toBe(201);
        expect(res.body.name).toBe('Provider Product');

        const dbProduct = await Product.findOne({ name: 'Provider Product' });
        expect(dbProduct.owner.toString()).toBe(userId);
    });
});

describe('PUT /api/products/:productId', () => {
    it('service_provider can update their own product', async () => {
        const { accessToken, userId } = await createServiceProviderUser({ email: 'sp1@test.com' });
        const product = await createProduct({ owner: userId });

        const res = await request(app)
            .put(`${BASE}/${product._id}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ name: 'Updated Name', price: 75 });

        expect(res.status).toBe(200);
        expect(res.body.name).toBe('Updated Name');
        expect(res.body.price).toBe(75);
    });

    it("service_provider cannot update another provider's product", async () => {
        const { userId: owner1Id } = await createServiceProviderUser({ email: 'sp1@test.com' });
        const { accessToken: sp2Token } = await createServiceProviderUser({ email: 'sp2@test.com' });
        const product = await createProduct({ owner: owner1Id });

        const res = await request(app)
            .put(`${BASE}/${product._id}`)
            .set('Authorization', `Bearer ${sp2Token}`)
            .send({ name: 'Hijacked Name' });

        expect(res.status).toBe(404);
    });

    it('admin can update any product', async () => {
        const { accessToken } = await createAdminUser();
        const product = await createProduct({ name: 'Original Name' });

        const res = await request(app)
            .put(`${BASE}/${product._id}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ name: 'Admin Updated Name' });

        expect(res.status).toBe(200);
        expect(res.body.name).toBe('Admin Updated Name');
    });
});

describe('DELETE /api/products/:productId', () => {
    it('service_provider can delete their own product', async () => {
        const { accessToken, userId } = await createServiceProviderUser({ email: 'sp1@test.com' });
        const product = await createProduct({ owner: userId });

        const res = await request(app)
            .delete(`${BASE}/${product._id}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        const dbProduct = await Product.findById(product._id);
        expect(dbProduct).toBeNull();
    });

    it("service_provider cannot delete another provider's product", async () => {
        const { userId: owner1Id } = await createServiceProviderUser({ email: 'sp1@test.com' });
        const { accessToken: sp2Token } = await createServiceProviderUser({ email: 'sp2@test.com' });
        const product = await createProduct({ owner: owner1Id });

        const res = await request(app)
            .delete(`${BASE}/${product._id}`)
            .set('Authorization', `Bearer ${sp2Token}`);

        expect(res.status).toBe(404);
    });
});

describe('GET /api/products/me/list', () => {
    it('returns only products owned by current user', async () => {
        const { accessToken, userId } = await createServiceProviderUser({ email: 'sp1@test.com' });
        const { userId: otherUserId } = await createServiceProviderUser({ email: 'sp2@test.com' });

        await createProduct({ name: 'My Product', owner: userId });
        await createProduct({ name: 'Other Product', owner: otherUserId });

        const res = await request(app)
            .get(`${BASE}/me/list`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        const names = res.body.map((p) => p.name);
        expect(names).toContain('My Product');
        expect(names).not.toContain('Other Product');
    });

    it('returns 401 without auth', async () => {
        const res = await request(app).get(`${BASE}/me/list`);
        expect(res.status).toBe(401);
    });
});
