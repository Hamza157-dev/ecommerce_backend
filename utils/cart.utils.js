/**
 * Cart-specific helpers: line enrichment, totals, meta.
 * Uses price utils for effective price.
 */

import { round, getEffectivePrice } from './price.js';

/** Minimal product fields for cart/order line display. */
export function toProductSnapshot(product) {
    return {
        _id: product._id,
        name: product.name,
        description: product.description,
        price: product.price,
        image: product.image,
        category: product.category,
        brand: product.brand,
    };
}

/** One cart line with product snapshot and prices. */
export function enrichLine(item, product) {
    const qty = item.quantity;
    const itemObj = item.toObject ? item.toObject() : { ...item };

    if (!product || !product.isActive) {
        return { ...itemObj, product: null, unitPrice: 0, lineTotal: 0, discountAmount: 0 };
    }

    const { unitPrice, discountPerUnit } = getEffectivePrice(product);
    const lineTotal = round(unitPrice * qty);
    const discountAmount = round(discountPerUnit * qty);

    return {
        ...itemObj,
        product: toProductSnapshot(product),
        unitPrice,
        lineTotal,
        discountAmount,
    };
}

/** Sum subtotal (before discount), discountTotal, and finalTotal from enriched lines. */
export function sumTotals(enrichedItems) {
    let subtotal = 0;
    let discountTotal = 0;
    for (const item of enrichedItems) {
        if (item.product) {
            subtotal = round(subtotal + item.product.price * item.quantity);
            discountTotal = round(discountTotal + item.discountAmount);
        }
    }
    return {
        subtotal,
        discountTotal,
        finalTotal: Math.max(0, round(subtotal - discountTotal)),
    };
}

/** Cart header for API response. */
export function cartMeta(cart) {
    return { id: cart.id, userId: cart.userId, status: cart.status };
}

/**
 * Build enriched cart with items and totals from a cart doc and product map.
 * Pure: no DB. Used by getCartWithTotals and checkout.
 */
export function buildCartWithTotals(cart, productById) {
    if (!cart.items?.length) {
        return { ...cartMeta(cart), items: [], subtotal: 0, discountTotal: 0, finalTotal: 0 };
    }
    const items = cart.items.map((item) =>
        enrichLine(item, productById.get(item.productId.toString()))
    );
    const totals = sumTotals(items);
    return { ...cartMeta(cart), items, ...totals };
}

/**
 * Map enriched cart lines to order line shape (productId, quantity, priceAtPurchase, productSnapshot).
 * Skips lines with no product (inactive or missing).
 */
export function enrichedItemsToOrderLines(enrichedItems) {
    return enrichedItems
        .filter((item) => item.product != null)
        .map((item) => {
            const img = item.product.image;
            const image = Array.isArray(img) ? img : img == null ? [] : [img];
            return {
                productId: item.productId,
                quantity: item.quantity,
                selectedSize: item.selectedSize,
                selectedColor: item.selectedColor,
                priceAtPurchase: item.unitPrice,
                productSnapshot: {
                    name: item.product.name,
                    description: item.product.description ?? '',
                    image,
                    category: item.product.category,
                    brand: item.product.brand,
                },
            };
        });
}
