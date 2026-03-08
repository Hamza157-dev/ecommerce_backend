import { User } from '../models/user.model.js';
import { Order } from '../models/order.model.js';
import { Product } from '../models/product.model.js';
import { adminStatsResponse } from '../utils/admin.response.js';

async function getUserStats() {
    const [total, users, serviceProviders, admins] = await Promise.all([
        User.countDocuments(),
        User.countDocuments({ role: 'user' }),
        User.countDocuments({ role: 'service_provider' }),
        User.countDocuments({ role: 'admin' }),
    ]);
    return { total, users, serviceProviders, admins };
}

async function getOrderStats() {
    const [byStatusRows, revenueRows] = await Promise.all([
        Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        Order.aggregate([
            { $match: { status: { $in: ['paid', 'shipped', 'delivered'] } } },
            { $group: { _id: null, totalRevenue: { $sum: '$finalTotal' } } },
        ]),
    ]);

    const byStatus = Object.fromEntries(byStatusRows.map((r) => [r._id, r.count]));
    const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
    const totalRevenue = revenueRows[0]?.totalRevenue ?? 0;

    return { total, byStatus, totalRevenue };
}

async function getProductStats() {
    const [total, active, topSelling] = await Promise.all([
        Product.countDocuments(),
        Product.countDocuments({ isActive: true }),
        Product.find({})
            .sort({ salesCount: -1 })
            .limit(5)
            .select('name salesCount rating price category')
            .lean(),
    ]);

    const topSellingShape = topSelling.map((p) => ({
        id: p._id,
        name: p.name,
        salesCount: p.salesCount,
        rating: p.rating,
        price: p.price,
        category: p.category,
    }));

    return { total, active, topSelling: topSellingShape };
}

export async function getAdminStatsService() {
    const [users, orders, products] = await Promise.all([
        getUserStats(),
        getOrderStats(),
        getProductStats(),
    ]);

    return adminStatsResponse({ users, orders, products }, 'Stats fetched successfully');
}
