import {
    createReviewService,
    getReviewsByProductService,
    getMyReviewsService,
    getReviewsForUserService,
    updateReviewService,
    deleteReviewService,
} from '../services/review.services.js';

export async function createReview(req, res, next) {
    try {
        const result = await createReviewService(req.user._id, req.body);
        res.status(201).send(result);
    } catch (error) {
        next(error);
    }
}

export async function updateReview(req, res, next) {
    try {
        const result = await updateReviewService(req.params.reviewId, req.user._id, req.body);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getReviewsForProduct(req, res, next) {
    try {
        const result = await getReviewsByProductService(req.params.productId, req.query);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getReviewsForUser(req, res, next) {
    try {
        const result = await getReviewsForUserService(req.params.userId, req.query);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getMyReviews(req, res, next) {
    try {
        const result = await getMyReviewsService(req.user._id, req.query);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function deleteReview(req, res, next) {
    try {
        const result = await deleteReviewService(req.params.reviewId, req.user._id);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}
