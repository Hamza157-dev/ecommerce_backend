import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { connectDB, clearDB, disconnectDB } from './helpers/db.helpers.js';
import { createRegularUser } from './helpers/auth.helpers.js';
import { createProduct } from './helpers/seed.helpers.js';
import { Cart } from '../models/cart.model.js';
import { Order } from '../models/order.model.js';

const BASE = '/api/cart';

beforeAll(async () => { await connectDB(); });
afterAll(async () => { await disconnectDB(); });
beforeEach(async () => { await clearDB(); });

describe('GET /api/cart', () => {
    it('returns 401 without auth', async () => {
        const res = await request(app).get(BASE);
        expect(res.status).toBe(401);
    });

    it('returns empty cart with zero totals for new user', async () => {
        const { accessToken } = await createRegularUser();
        const res = await request(app).get(BASE).set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.items).toEqual([]);
        expect(res.body.subtotal).toBe(0);
        expect(res.body.finalTotal).toBe(0);
    });
});

describe('POST /api/cart/items', () => {
    it('adds item to cart and returns updated cart', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct({ price: 20, stock: 10 });

        const res = await request(app)
            .post(`${BASE}/items`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, quantity: 2 });

        expect(res.status).toBe(201);
        expect(res.body.items).toHaveLength(1);
        expect(res.body.items[0].quantity).toBe(2);
    });

    it('increments quantity when same product added again', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct({ stock: 10 });

        await request(app)
            .post(`${BASE}/items`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, quantity: 2 });

        await request(app)
            .post(`${BASE}/items`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, quantity: 3 });

        const cartRes = await request(app).get(BASE).set('Authorization', `Bearer ${accessToken}`);
        expect(cartRes.body.items).toHaveLength(1);
        expect(cartRes.body.items[0].quantity).toBe(5);
    });

    it('returns 400 for inactive product', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct({ isActive: false });

        const res = await request(app)
            .post(`${BASE}/items`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, quantity: 1 });

        expect(res.status).toBe(400);
    });

    it('returns 400 for quantity 0', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct();

        const res = await request(app)
            .post(`${BASE}/items`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, quantity: 0 });

        expect(res.status).toBe(400);
    });
});

describe('PUT /api/cart/items/:productId', () => {
    it('updates item quantity', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct({ stock: 10 });

        await request(app)
            .post(`${BASE}/items`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, quantity: 2 });

        const res = await request(app)
            .put(`${BASE}/items/${product._id}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ quantity: 5 });

        expect(res.status).toBe(200);
        expect(res.body.items[0].quantity).toBe(5);
    });
});

describe('DELETE /api/cart/items/:productId', () => {
    it('removes item from cart', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct({ stock: 10 });

        await request(app)
            .post(`${BASE}/items`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, quantity: 1 });

        const res = await request(app)
            .delete(`${BASE}/items/${product._id}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.items).toHaveLength(0);
    });

    it('returns 404 when item not in cart', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct();

        const res = await request(app)
            .delete(`${BASE}/items/${product._id}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(404);
    });
});

describe('POST /api/cart/checkout', () => {
    it('creates order, converts cart status, captures product snapshot', async () => {
        const { accessToken, userId } = await createRegularUser();
        const product = await createProduct({ price: 50, stock: 10, name: 'Checkout Product' });

        await request(app)
            .post(`${BASE}/items`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, quantity: 2 });

        const res = await request(app)
            .post(`${BASE}/checkout`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                shippingAddress: '123 Main St, Test City',
                paymentMethod: 'cash_on_delivery',
                shippingPrice: 5,
                tax: 0,
            });

        expect(res.status).toBe(201);
        expect(res.body.status).toBe('pending');
        expect(res.body.paymentMethod).toBe('cash_on_delivery');
        expect(res.body.shippingAddress).toBe('123 Main St, Test City');
        // 2 x $50 + $5 shipping = $105
        expect(res.body.finalTotal).toBe(105);
        expect(res.body.items[0].productSnapshot.name).toBe('Checkout Product');

        // Cart should be converted
        const cart = await Cart.findOne({ userId });
        expect(cart.status).toBe('converted');
    });

    it('returns 400 on checkout with empty cart', async () => {
        const { accessToken } = await createRegularUser();

        const res = await request(app)
            .post(`${BASE}/checkout`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                shippingAddress: '123 Main St',
                paymentMethod: 'cash_on_delivery',
            });

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/empty/i);
    });

    it('returns 400 if paymentMethod is invalid', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct({ stock: 5 });

        await request(app)
            .post(`${BASE}/items`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, quantity: 1 });

        const res = await request(app)
            .post(`${BASE}/checkout`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                shippingAddress: '123 Main St',
                paymentMethod: 'bitcoin',
            });

        expect(res.status).toBe(400);
    });

    it('calculates correct finalTotal including shipping and tax', async () => {
        const { accessToken } = await createRegularUser();
        const product = await createProduct({ price: 100, stock: 5 });

        await request(app)
            .post(`${BASE}/items`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ productId: product._id, quantity: 1 });

        const res = await request(app)
            .post(`${BASE}/checkout`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({
                shippingAddress: '456 Oak Ave',
                paymentMethod: 'credit_card',
                shippingPrice: 10,
                tax: 8.5,
            });

        expect(res.status).toBe(201);
        // $100 + $10 shipping + $8.50 tax = $118.50
        expect(res.body.finalTotal).toBe(118.5);
    });
});
