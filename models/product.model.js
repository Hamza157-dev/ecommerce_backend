import mongoose from 'mongoose';
import Joi from 'joi';

const productSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    price: {
        type: Number,
        required: true
    },
    color: {
        lowercase: true,
        type: String,
        required: true
    },
    size: {
        type: [String],
        required: true
    },
    description: {
        type: String,
        required: true
    },
    image: {
        type: [String],
        required: true
    },
    category: {
        lowercase: true,
        type: String,
        required: true
    },
    stock: {
        type: Number,
        required: true,
        min: 0
    },
    brand: { type: String, required: true },
    rating: {
        type: Number,
        default: 0,
    },
    salesCount: {
        type: Number,
        default: 0,
    },
    favoriteCount: {
        type: Number,
        default: 0,
        min: 0,
    },
    discount: {
        isActive: { type: Boolean, default: false },
        discountPercentage: { type: Number, default: 0 },
        discountStartDate: { type: Date },
        discountEndDate: { type: Date },
    },
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Users',
        required: true,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    lowStockThreshold: {
        type: Number,
        default: 5,
        min: 0,
    },
    lastLowStockNotificationAt: {
        type: Date,
        default: null,
    },
    lastOutOfStockNotificationAt: {
        type: Date,
        default: null,
    },
}, { timestamps: true });

productSchema.index({ isActive: 1, createdAt: -1 });
productSchema.index({ owner: 1, createdAt: -1 });
productSchema.index({ category: 1, isActive: 1 });

export const Product = mongoose.model('Product', productSchema);


export function validateProduct(data) {
    const schema = Joi.object({
        name: Joi.string().min(3).max(100).required(),
        price: Joi.number().min(0).required(),
        color: Joi.string().min(3).max(100).required(),
        size: Joi.array().items(Joi.string()).required(),
        description: Joi.string().min(3).max(1000).required(),
        image: Joi.alternatives().try(
            Joi.string().uri(),
            Joi.array().items(Joi.string().uri())
        ).required(),
        stock: Joi.number().min(0).required(),
        brand: Joi.string().min(3).max(100).required(),
        category: Joi.string().min(3).max(100).required(),
        owner: Joi.string().length(24).hex().optional(),
        discount: Joi.object({
            isActive: Joi.boolean().required(),
            discountPercentage: Joi.number().min(0).max(100).required(),
            discountStartDate: Joi.date().required(),
            discountEndDate: Joi.date().required(),
        }).optional(),
        lowStockThreshold: Joi.number().min(0).optional(),
    });
    return schema.validate(data);
}


