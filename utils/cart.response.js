/**
 * Returns a safe cart item for API responses.
 */
function cartItemResponse(item) {
    if (!item) return null;
    const doc = item.toObject ? item.toObject() : item;
    const { __v, ...rest } = doc;
    return {
        id: rest._id,
        productId: rest.productId,
        quantity: rest.quantity,
        selectedSize: rest.selectedSize,
        selectedColor: rest.selectedColor,
    };
}

/**
 * Returns a safe cart object for API responses.
 * Use this everywhere you send cart data to the client.
 */
export function cartResponse(cart, message) {
    if (!cart) return message ? { message } : null;
    const doc = cart.toObject ? cart.toObject() : cart;
    const { __v, ...rest } = doc;
    return {
        id: rest._id,
        userId: rest.userId,
        items: (rest.items || []).map((item) => cartItemResponse(item)),
        status: rest.status,
        createdAt: rest.createdAt,
        updatedAt: rest.updatedAt,
        message : message,
    };
}

/**
 * Returns an array of cart responses. Use for list endpoints.
 */
export function cartListResponse(carts, message) {
    if (!Array.isArray(carts)) return null;
    const items = carts.map((c) => cartResponse(c));
    if (message) return { carts: items, message };
    return { carts: items };
}
