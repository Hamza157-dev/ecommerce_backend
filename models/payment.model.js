import mongoose from 'mongoose';
import Joi from 'joi';

const paymentSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order',
            required: true,
        },
        /** Stripe Payment Intent id (e.g. pi_xxx). Primary for webhook lookup. */
        stripePaymentIntentId: {
            type: String,
            trim: true,
        },
        /** Stripe Checkout Session id (e.g. cs_xxx). Set when using Stripe Checkout. */
        stripeSessionId: {
            type: String,
            trim: true,
        },
        /** Amount in smallest currency unit (cents for USD). */
        amount: {
            type: Number,
            required: true,
            min: 0,
        },
        currency: {
            type: String,
            required: true,
            default: 'usd',
            trim: true,
            uppercase: true,
            maxlength: 3,
        },
        status: {
            type: String,
            required: true,
            enum: ['pending', 'succeeded', 'failed', 'cancelled', 'refunded', 'partially_refunded'],
            default: 'pending',
        },
        /** e.g. 'card', 'stripe' */
        paymentMethod: {
            type: String,
            default: 'card',
            trim: true,
        },
        stripeCustomerId: {
            type: String,
            trim: true,
            sparse: true,
        },
        /** Amount refunded so far, in smallest currency unit (cents). */
        amountRefunded: {
            type: Number,
            default: 0,
            min: 0,
        },
        /** Receipt or invoice URL from Stripe, if available. */
        receiptUrl: {
            type: String,
            trim: true,
        },
        /** Store Stripe metadata for idempotency / lookup (e.g. orderId, userId). */
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
    },
    { timestamps: true }
);

/** Indexes: define only here to avoid duplicate index warnings (no index/sparse on fields). */
paymentSchema.index({ stripePaymentIntentId: 1 }, { sparse: true, name: 'payment_stripePaymentIntentId_1' });
paymentSchema.index({ stripeSessionId: 1 }, { sparse: true, name: 'payment_stripeSessionId_1' });
paymentSchema.index({ orderId: 1 });
paymentSchema.index({ userId: 1, createdAt: -1 }, { name: 'payment_userId_createdAt_-1' });

export const Payment = mongoose.model('Payment', paymentSchema);

export function validatePaymentCreate(data) {
    const schema = Joi.object({
        orderId: Joi.string().hex().length(24).required(),
        amount: Joi.number().integer().min(1).required(),
        currency: Joi.string().length(3).uppercase().default('usd'),
        metadata: Joi.object().pattern(Joi.string(), Joi.string()).optional(),
    });
    return schema.validate(data);
}

export function validatePaymentRefund(data) {
    const schema = Joi.object({
        amount: Joi.number().integer().min(1).optional(),
        reason: Joi.string().valid('duplicate', 'fraudulent', 'requested_by_customer').optional(),
    });
    return schema.validate(data);
}
