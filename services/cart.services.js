import { Cart, validateCartCheckout } from '../models/cart.model.js';
import { Product } from '../models/product.model.js';
import { Order } from '../models/order.model.js';
import { ServiceError } from '../utils/service.error.js';
import { cartResponse } from '../utils/cart.response.js';
import { orderResponse } from '../utils/order.response.js';
import { cartMeta, buildCartWithTotals, enrichedItemsToOrderLines } from '../utils/cart.utils.js';
import { round } from '../utils/price.js';
import { notifyOrderPlaced, notifyServiceProviderOrderReceived } from './notification.services.js';

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

async function getOrCreateActiveCart(userId) {
    const active = await Cart.findOne({ userId, status: 'active' });
    if (active) return active;

    const existing = await Cart.findOne({ userId });
    if (existing) {
        existing.status = 'active';
        existing.items = []; // Fresh start when reactivating an abandoned cart
        await existing.save();
        return existing;
    }

    const cart = new Cart({ userId, items: [], status: 'active' });
    await cart.save();
    return cart;
}

function clearActiveCart(cart) {
    cart.items = [];
    cart.status = 'converted';
    return cart.save();
}

function findCartItem(cart, productId) {
    const pid = String(productId);
    return cart.items.find((item) => item.productId.toString() === pid) ?? null;
}

function ensureProductCanBeAdded(product) {
    if (!product) throw new ServiceError('Product not found', 404);
    if (!product.isActive) throw new ServiceError('Product is not available', 400);
}

function ensureQuantity(quantity) {
    const q = Number(quantity);
    if (!Number.isInteger(q) || q < 1) {
        throw new ServiceError('Quantity must be a positive integer', 400);
    }
    return q;
}

async function loadCartWithProducts(cart) {
    if (!cart.items?.length) {
        return { cart, byId: new Map() };
    }
    const productIds = cart.items.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: productIds } });
    const byId = new Map(products.map((p) => [p._id.toString(), p]));
    return { cart, byId };
}

// -----------------------------------------------------------------------------
// Public API
// -----------------------------------------------------------------------------

export async function getCartWithTotalsService(userId) {
    const cart = await getOrCreateActiveCart(userId);
    if (!cart.items?.length) {
        return { ...cartMeta(cart), items: [], subtotal: 0, discountTotal: 0, finalTotal: 0 };
    }
    const { byId } = await loadCartWithProducts(cart);
    return buildCartWithTotals(cart, byId);
}

export async function addToCartService(data) {
    const { userId, productId, quantity, selectedSize, selectedColor } = data;
    const qty = ensureQuantity(quantity);

    const [product, cart] = await Promise.all([
        Product.findById(productId),
        getOrCreateActiveCart(userId),
    ]);

    ensureProductCanBeAdded(product);

    const pid = String(productId);
    const existingItem = findCartItem(cart, pid);
    if (existingItem) {
        existingItem.quantity += qty;
    } else {
        cart.items.push({ productId, quantity: qty, selectedSize, selectedColor });
    }

    await cart.save();
    return cartResponse(cart, 'Product added to cart successfully');
}

export async function updateCartItemService(data) {
    const { userId, productId, quantity, selectedSize, selectedColor } = data;
    const qty = ensureQuantity(quantity);

    const cart = await getOrCreateActiveCart(userId);
    const existingItem = findCartItem(cart, productId);

    if (existingItem) {
        existingItem.quantity = qty;
        if (selectedSize !== undefined) existingItem.selectedSize = selectedSize;
        if (selectedColor !== undefined) existingItem.selectedColor = selectedColor;
    } else {
        cart.items.push({ productId, quantity: qty, selectedSize, selectedColor });
    }

    await cart.save();
    return cartResponse(cart, 'Cart item updated successfully');
}

export async function removeItemFromCartService(data) {
    const { userId, productId } = data;
    const pid = String(productId);

    const cart = await getOrCreateActiveCart(userId);
    const existingItem = findCartItem(cart, pid);
    if (!existingItem) {
        throw new ServiceError('Item not in cart', 404);
    }

    cart.items = cart.items.filter((item) => item.productId.toString() !== pid);
    await cart.save();
    return cartResponse(cart, 'Item removed from cart successfully');
}

export async function checkoutCartToOrderService(data) {
    const { userId, shippingAddress, paymentMethod, shippingPrice = 0, tax = 0, orderNotes } = data;

    const { error } = validateCartCheckout({
        shippingAddress,
        paymentMethod,
        shippingPrice,
        tax,
        orderNotes,
    });
    if (error) throw new ServiceError(error.details[0].message, 400);

    const cart = await getOrCreateActiveCart(userId);
    if (!cart.items?.length) throw new ServiceError('Cart is empty', 400);

    const { byId } = await loadCartWithProducts(cart);
    const cartWithTotals = buildCartWithTotals(cart, byId);

    const orderItems = enrichedItemsToOrderLines(cartWithTotals.items);
    if (!orderItems.length) {
        throw new ServiceError('No valid items in cart', 400);
    }

    const finalTotal = round(
        cartWithTotals.finalTotal + Number(shippingPrice) + Number(tax)
    );

    const orderPayload = {
        userId,
        items: orderItems,
        status: 'pending',
        paymentMethod,
        shippingAddress,
        shippingPrice: round(Number(shippingPrice)),
        tax: round(Number(tax)),
        discount: cartWithTotals.discountTotal,
        totalPrice: cartWithTotals.subtotal,
        finalTotal,
        orderNotes: orderNotes ?? undefined,
    };

    const order = await Order.create(orderPayload);
    await clearActiveCart(cart);

    notifyOrderPlaced(order.userId, order._id).catch((err) =>
        console.error('[Notification] notifyOrderPlaced failed:', err.message)
    );

    const productIds = order.items.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: productIds } }).select('owner name').lean();
    const productById = new Map(products.map((p) => [p._id.toString(), p]));
    const ownerProductsMap = {};
    for (const item of order.items) {
        const pid = item.productId.toString();
        const product = productById.get(pid);
        if (!product?.owner) continue;
        const ownerId = product.owner.toString();
        if (!ownerProductsMap[ownerId]) ownerProductsMap[ownerId] = [];
        ownerProductsMap[ownerId].push({
            productId: pid,
            productName: item.productSnapshot?.name ?? product.name ?? 'Product',
            quantity: item.quantity,
        });
    }
    if (Object.keys(ownerProductsMap).length) {
        notifyServiceProviderOrderReceived(ownerProductsMap, order._id).catch((err) =>
            console.error('[Notification] notifyServiceProviderOrderReceived failed:', err.message)
        );
    }

    return orderResponse(order, 'Order placed successfully');
}

export async function clearCartService(userId) {
    const cart = await getOrCreateActiveCart(userId);
    await clearActiveCart(cart);
    return { message: 'Cart cleared successfully' };
}
