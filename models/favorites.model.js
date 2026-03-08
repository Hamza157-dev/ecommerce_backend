import mongoose from "mongoose";
import Joi from "joi";

const favoriteSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Users",
        required: true,
    },
    productId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true,
    },
}, { timestamps: true });

favoriteSchema.index({ userId: 1, productId: 1 });
favoriteSchema.index({ userId: 1, createdAt: -1 });

export const Favorites = mongoose.model('Favorites', favoriteSchema);

export function validateFavorite(data) {
    const schema = Joi.object({
        productId: Joi.string().required(),
    });

    return schema.validate(data);
}
