import { addFavoriteService, removeFavoriteService, getMyFavoritesService, getUserFavoritesService, checkFavoriteService } from '../services/favorite.services.js';

export async function addFavorite(req, res, next) {
    try {
        const result = await addFavoriteService(req.user._id, req.body);
        res.status(201).send(result);
    } catch (error) {
        next(error);
    }
}

export async function removeFavorite(req, res, next) {
    try {
        const result = await removeFavoriteService(req.user._id, req.params.productId);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getMyFavorites(req, res, next) {
    try {
        const result = await getMyFavoritesService(req.user._id);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getUserFavorites(req, res, next) {
    try {
        const result = await getUserFavoritesService(req.params.userId);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function checkFavorite(req, res, next) {
    try {
        const result = await checkFavoriteService(req.user._id, req.params.productId);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}