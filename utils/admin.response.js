/**
 * Shapes admin dashboard stats for API responses.
 */
export function adminStatsResponse(stats, message) {
    if (!stats) return null;
    const payload = {
        users: stats.users,
        orders: stats.orders,
        products: stats.products,
        ...(message && { message }),
    };
    return payload;
}
