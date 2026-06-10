import mongoose from 'mongoose';
import { Product } from '../../models/product.model.js';
import { Order } from '../../models/order.model.js';
import { Cart } from '../../models/cart.model.js';
import { Payment } from '../../models/payment.model.js';

/** Create a test product with sensible defaults. */
export async function createProduct(overrides = {}) {
    const product = await Product.create({
        name: overrides.name || 'Test Product',
        price: overrides.price ?? 50,
        color: overrides.color || 'red',
        size: overrides.size || ['S', 'M', 'L'],
        description: overrides.description || 'A product for testing purposes',
        image: overrides.image || ['https://example.com/img.jpg'],
        category: overrides.category || 'electronics',
        stock: overrides.stock ?? 100,
        brand: overrides.brand || 'TestBrand',
        isActive: overrides.isActive !== undefined ? overrides.isActive : true,
        owner: overrides.owner || new mongoose.Types.ObjectId(),
        rating: overrides.rating || 0,
        ...(overrides.discount && { discount: overrides.discount }),
    });
    return product;
}

/**
 * Create an order with given status directly in DB.
 * items: array of { productId, quantity, priceAtPurchase }
 */
export async function createOrder(userId, items, overrides = {}) {
    const orderItems = items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        selectedSize: item.selectedSize,
        selectedColor: item.selectedColor,
        priceAtPurchase: item.priceAtPurchase ?? 50,
        productSnapshot: {
            name: item.name || 'Test Product',
            description: 'Test',
            image: [],
            category: 'electronics',
            brand: 'TestBrand',
        },
    }));

    const totalPrice = orderItems.reduce((s, i) => s + i.priceAtPurchase * i.quantity, 0);
    const finalTotal = totalPrice + (overrides.shippingPrice || 0) + (overrides.tax || 0);

    const order = await Order.create({
        userId,
        items: orderItems,
        status: overrides.status || 'pending',
        paymentMethod: overrides.paymentMethod || 'cash_on_delivery',
        shippingAddress: overrides.shippingAddress || '123 Test Street',
        shippingPrice: overrides.shippingPrice ?? 0,
        tax: overrides.tax ?? 0,
        discount: overrides.discount ?? 0,
        totalPrice,
        finalTotal,
        orderNotes: overrides.orderNotes,
        trackingNumber: overrides.trackingNumber,
    });
    return order;
}

/** Create a payment record linked to an order. */
export async function createPayment(userId, orderId, overrides = {}) {
    const payment = await Payment.create({
        userId,
        orderId,
        stripePaymentIntentId: overrides.stripePaymentIntentId || 'pi_test_123',
        amount: overrides.amount ?? 5000,
        currency: overrides.currency || 'USD',
        status: overrides.status || 'pending',
        paymentMethod: 'card',
    });
    return payment;
}

/** Create a cart with items for a user. */
export async function createCartWithItems(userId, items) {
    const cart = await Cart.create({
        userId,
        items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            selectedSize: i.selectedSize,
            selectedColor: i.selectedColor,
        })),
        status: 'active',
    });
    return cart;
}
