import mongoose from 'mongoose';
import Joi from 'joi';

const reviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true,
    },
    comment: {
      type: String,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

reviewSchema.index({ productId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1, productId: 1 });

export const Reviews = mongoose.model('Reviews', reviewSchema);

export function validateCreateReview(data) {
  const schema = Joi.object({
    productId: Joi.string().required(),
    orderId: Joi.string().required(),
    rating: Joi.number().integer().min(1).max(5).required(),
    comment: Joi.string().max(1000).optional(),
  });

  return schema.validate(data);
}

export function validateUpdateReview(data) {
  const schema = Joi.object({
    rating: Joi.number().integer().min(1).max(5).optional(),
    comment: Joi.string().max(1000).allow('').optional(),
  }).min(1); // At least one field must be provided

  return schema.validate(data);
}
