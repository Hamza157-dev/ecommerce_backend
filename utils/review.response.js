/**
 * Safe review object for API responses.
 */
export function reviewResponse(review, message) {
    if (!review && message) return { message };
    if (!review) return null;
    const doc = review.toObject ? review.toObject() : review;
    const { __v, ...rest } = doc;
    return {
        id: rest._id,
        userId: rest.userId,
        productId: rest.productId,
        orderId: rest.orderId,
        rating: rest.rating,
        comment: rest.comment,
        createdAt: rest.createdAt,
        updatedAt: rest.updatedAt,
        ...(message && { message }),
    };
}

/** Normalize a populated doc so it exposes `id` instead of `_id`. */
function withId(obj) {
    if (obj && typeof obj === 'object' && obj._id != null) {
        const { _id, ...rest } = obj;
        return { id: _id, ...rest };
    }
    return obj;
}

/** List of reviews with optional pagination. Preserves populated fields (e.g. userId, productId). */
export function reviewListResponse(reviews, pagination, message) {
    if (!Array.isArray(reviews)) return null;
    const items = reviews.map((r) => {
        const doc = r.toObject ? r.toObject() : { ...r };
        const { __v, _id, ...rest } = doc;
        return {
            id: _id ?? r._id,
            ...rest,
            userId: withId(rest.userId),
            productId: withId(rest.productId),
            orderId: withId(rest.orderId),
        };
    });
    const payload = pagination ? { reviews: items, pagination } : { reviews: items };
    if (message) payload.message = message;
    return payload;
}
