/**
 * Safe favorite record for API responses.
 */
export function favoriteResponse(favorite, message) {
    if (!favorite && message) return { message };
    if (!favorite) return null;
    const doc = favorite.toObject ? favorite.toObject() : favorite;
    const { __v, ...rest } = doc;
    return {
        id: rest._id,
        userId: rest.userId,
        productId: rest.productId,
        createdAt: rest.createdAt,
        ...(message && { message }),
    };
}

/** List of favorite product IDs (for getMyFavorites / getUserFavorites when returning IDs only). */
export function favoriteIdsResponse(productIds, message) {
    if (!Array.isArray(productIds)) return null;
    if (message) return { productIds, message };
    return { productIds };
}
