import { Favorites, validateFavorite } from '../models/favorites.model.js';
import { Product } from '../models/product.model.js';
import { User } from '../models/user.model.js';
import { ServiceError } from '../utils/service.error.js';
import { favoriteResponse, favoriteIdsResponse } from '../utils/favorite.response.js';

export async function addFavoriteService(userId, data) {
    const { error } = validateFavorite(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const productId = data.productId;

    const product = await Product.findById(productId);
    if (!product) throw new ServiceError('Product not found', 404);
    if (!product.isActive) throw new ServiceError('Product is not available', 400);

    const existing = await Favorites.findOne({ userId, productId });
    if (existing) throw new ServiceError('Product is already in favorites', 400);

    const favorite = new Favorites({ userId, productId });
    await favorite.save();

    await Product.findByIdAndUpdate(productId, { $inc: { favoriteCount: 1 } });

    return favoriteResponse(favorite, 'Added to favorites');
}

export async function removeFavoriteService(userId, productId) {
    const favorite = await Favorites.findOneAndDelete({ userId, productId });
    if (!favorite) throw new ServiceError('Favorite not found', 404);

    await Product.findByIdAndUpdate(productId, { $inc: { favoriteCount: -1 } });

    return favoriteResponse(null, 'Removed from favorites');
}

export async function getMyFavoritesService(userId) {
    const favorites = await Favorites.find({ userId })
        .select('productId')
        .sort({ createdAt: -1 })
        .lean();

    const productIds = favorites.map((f) => f.productId);
    return favoriteIdsResponse(productIds, 'Favorites fetched successfully');
}

export async function getUserFavoritesService(targetUserId) {
    const user = await User.findById(targetUserId);
    if (!user) throw new ServiceError('User not found', 404);

    const favorites = await Favorites.find({ userId: targetUserId })
        .select('productId')
        .sort({ createdAt: -1 })
        .lean();

    const productIds = favorites.map((f) => f.productId);
    return favoriteIdsResponse(productIds, 'Favorites fetched successfully');
}

export async function checkFavoriteService(userId, productId) {
    const favorite = await Favorites.findOne({ userId, productId });
    return { isFavorited: !!favorite };
}
