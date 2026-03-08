import mongoose from 'mongoose';
import { Reviews, validateCreateReview, validateUpdateReview } from '../models/review.model.js';
import { Order } from '../models/order.model.js';
import { Product } from '../models/product.model.js';
import { ServiceError } from '../utils/service.error.js';
import { reviewResponse, reviewListResponse } from '../utils/review.response.js';

const defaultPage = 1;
const defaultLimit = 20;

async function recalcAndUpdateProductRating(productId) {
    const stats = await Reviews.aggregate([
        { $match: { productId: new mongoose.Types.ObjectId(productId) } },
        { $group: { _id: null, avgRating: { $avg: '$rating' } } },
    ]);
    const avgRating = stats[0]?.avgRating ?? 0;
    await Product.findByIdAndUpdate(productId, { rating: Math.round(avgRating * 100) / 100 });
}

export async function createReviewService(userId, data) {
    const { error } = validateCreateReview(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const order = await Order.findById(data.orderId);
    if (!order) throw new ServiceError('Order not found', 404);
    if (order.userId.toString() !== userId) {
        throw new ServiceError('You do not have access to this order', 403);
    }
    if (order.status !== 'delivered') {
        throw new ServiceError('You can only review delivered orders', 400);
    }

    const lineForProduct = order.items.find(
        (item) => item.productId.toString() === data.productId
    );
    if (!lineForProduct) {
        throw new ServiceError('This product is not part of the specified order', 400);
    }

    const existing = await Reviews.findOne({ userId, productId: data.productId });
    if (existing) throw new ServiceError('You have already reviewed this product', 400);

    const review = new Reviews({
        userId,
        productId: data.productId,
        orderId: data.orderId,
        rating: data.rating,
        comment: data.comment,
    });
    await review.save();

    await recalcAndUpdateProductRating(review.productId);

    return reviewResponse(review, 'Review created successfully');
}

export async function getReviewsByProductService(productId, options = {}) {
    const product = await Product.findById(productId);
    if (!product) throw new ServiceError('Product not found', 404);

    const page = parseInt(options.page, 10) || defaultPage;
    const limit = parseInt(options.limit, 10) || defaultLimit;
    const skip = (page - 1) * limit;
    const sortBy = options.sortBy || 'createdAt';
    const sortOrder = options.sortOrder === 'asc' ? 1 : -1;

    const [reviews, total] = await Promise.all([
        Reviews.find({ productId })
            .populate({ path: 'userId', select: 'name email' })
            .sort({ [sortBy]: sortOrder })
            .skip(skip)
            .limit(limit)
            .lean(),
        Reviews.countDocuments({ productId }),
    ]);

    const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
    };

    return reviewListResponse(reviews, pagination, 'Reviews fetched successfully');
}//TODO: Populate

export async function getMyReviewsService(userId, options = {}) {
    const page = parseInt(options.page, 10) || defaultPage;
    const limit = parseInt(options.limit, 10) || defaultLimit;
    const skip = (page - 1) * limit;
    const sortBy = options.sortBy || 'createdAt';
    const sortOrder = options.sortOrder === 'asc' ? 1 : -1;

    const [reviews, total] = await Promise.all([
        Reviews.find({ userId })
            .populate({ path: 'productId', select: 'name image' })
            .populate({ path: 'orderId', select: 'status' })
            .sort({ [sortBy]: sortOrder })
            .skip(skip)
            .limit(limit)
            .lean(),
        Reviews.countDocuments({ userId }),
    ]);

    const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
    };

    return reviewListResponse(reviews, pagination, 'Reviews fetched successfully');
}//TODO: Populate

export async function getReviewsForUserService(targetUserId, options = {}) {
    const page = parseInt(options.page, 10) || defaultPage;
    const limit = parseInt(options.limit, 10) || defaultLimit;
    const skip = (page - 1) * limit;
    const sortBy = options.sortBy || 'createdAt';
    const sortOrder = options.sortOrder === 'asc' ? 1 : -1;

    const [reviews, total] = await Promise.all([
        Reviews.find({ userId: targetUserId })
            .populate({ path: 'productId', select: 'name image' })
            .sort({ [sortBy]: sortOrder })
            .skip(skip)
            .limit(limit)
            .lean(),
        Reviews.countDocuments({ userId: targetUserId }),
    ]);

    const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
    };

    return reviewListResponse(reviews, pagination, 'Reviews fetched successfully');
}//TODO: Populate

export async function updateReviewService(reviewId, userId, data) {
    const { error } = validateUpdateReview(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const review = await Reviews.findById(reviewId);
    if (!review) throw new ServiceError('Review not found', 404);
    if (review.userId.toString() !== userId) {
        throw new ServiceError('You can only update your own reviews', 403);
    }

    if (data.rating !== undefined) review.rating = data.rating;
    if (data.comment !== undefined) review.comment = data.comment;
    await review.save();

    await recalcAndUpdateProductRating(review.productId);

    return reviewResponse(review, 'Review updated successfully');
}

export async function deleteReviewService(reviewId, userId) {
    const review = await Reviews.findById(reviewId);
    if (!review) throw new ServiceError('Review not found', 404);
    if (review.userId.toString() !== userId) {
        throw new ServiceError('You can only delete your own reviews', 403);
    }

    const productId = review.productId;
    await review.deleteOne();

    await recalcAndUpdateProductRating(productId);

    return reviewResponse(null, 'Review deleted successfully');
}
