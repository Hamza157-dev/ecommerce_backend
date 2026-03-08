import mongoose from 'mongoose';
import Joi from 'joi';

const cartItemSchema = new mongoose.Schema(
    {
      productId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
      },
      quantity: {
        type: Number,
        required: true,
        min: 1,
      },
      selectedSize: { type: String },
      selectedColor: { type: String },
    },
    { _id: true }
  );
  
  const cartSchema = new mongoose.Schema(
    {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Users',
        required: true,
        unique: true, // one cart per user
      },
      items: [cartItemSchema],
      status: {
        type: String,
        enum: ['active', 'converted', 'abandoned'],
        default: 'active',
      },
    },
    { timestamps: true }
  );

/* userId already has a unique index from unique: true on the field; avoid duplicate. */
cartSchema.index({ userId: 1, status: 1 });

export const Cart = mongoose.model('Cart', cartSchema);

export function validateAddToCart(data) {
    const schema = Joi.object({
      productId: Joi.string().required(),
      quantity: Joi.number().integer().min(1).required(),
      selectedSize: Joi.string().optional(),
      selectedColor: Joi.string().optional(),
    });
  
    return schema.validate(data);
  }
  
  export function validateUpdateCartItem(data) {
    const schema = Joi.object({
      quantity: Joi.number().integer().min(1).required(),
    });
  
    return schema.validate(data);
  }
  
  export function validateCartCheckout(data) {
    const schema = Joi.object({
      shippingAddress: Joi.string().min(3).max(200).required(),
      paymentMethod: Joi.string()
        .valid('cash_on_delivery', 'credit_card', 'paypal')
        .required(),
      shippingPrice: Joi.number().min(0).default(0),
      tax: Joi.number().min(0).default(0),
      orderNotes: Joi.string().max(500).optional(),
    });
  
    return schema.validate(data);
  }