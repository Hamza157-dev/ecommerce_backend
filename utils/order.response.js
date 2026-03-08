/**
 * Returns a safe order object for API responses.
 * Use this everywhere you send order data to the client.
 */
export function orderResponse(order, message) {
    if (!order && message) return { message };
    if (!order) return null;
    const doc = order.toObject ? order.toObject() : order;
    const { __v, ...rest } = doc;
    return {
        id: rest._id,
        userId: rest.userId,
        items: rest.items,
        // items: {
        //     productId: rest._id,
        //     quantity: rest.quantity,
        //     selectedSize: rest.selectedSize,
        //     selectedColor: rest.selectedColor,
        //     priceAtPurchase: rest.priceAtPurchase,
        //     productSnapshot: rest.productSnapshot
        // },
        status: rest.status,
        paymentMethod: rest.paymentMethod,
        shippingAddress: rest.shippingAddress,
        shippingPrice: rest.shippingPrice,
        tax: rest.tax,
        discount: rest.discount,
        totalPrice: rest.totalPrice,
        finalTotal: rest.finalTotal,
        trackingNumber: rest.trackingNumber,
        orderNotes: rest.orderNotes,
        createdAt: rest.createdAt,
        updatedAt: rest.updatedAt,
        ...(message && { message }),
    };
}

/** Returns an array of order responses. Use for list endpoints. */
export function orderListResponse(orders, message) {
    if (!Array.isArray(orders)) return null;
    const items = orders.map((o) => orderResponse(o));
    if (message) return { orders: items, message };
    return { orders: items };
}
