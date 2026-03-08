import mongoose from 'mongoose';
import Joi from 'joi';

const roundToTwoDecimals = (v) => Math.round(Number(v) * 100) / 100;

const orderSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Users",
        required: true,
    },

    items: [
        {
            productId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Product",
                required: true,
            },
            quantity: {
                type: Number,
                required: true,
                min: 1,
            },
            selectedSize: { type: String },
            selectedColor: { type: String },
            priceAtPurchase: {
                type: Number,
                required: true,
                set: (v) => roundToTwoDecimals(v),
            },
            productSnapshot: {
                name: { type: String, required: true },
                description: { type: String },
                image: [{ type: String }],
                category: { type: String, required: true },
                brand: { type: String, required: true },
            },
        }
    ],
    status: {
        type: String,
        enum: ["pending", "paid", "shipped", "delivered", "cancelled"],
        default: "pending",
    },

    paymentMethod: {
        type: String,
        enum: ["cash_on_delivery", "credit_card", "paypal"],
        required: true,
    },

    shippingAddress: {
        type: String,
        required: true,
    },

    shippingPrice: {
        type: Number,
        default: 0,
        set: (v) => roundToTwoDecimals(v),
    },

    tax: {
        type: Number,
        default: 0,
        set: (v) => roundToTwoDecimals(v),
    },

    discount: {
        type: Number,
        default: 0,
        set: (v) => roundToTwoDecimals(v),
    },

    totalPrice: {
        type: Number,
        required: true,
        set: (v) => roundToTwoDecimals(v),
    },

    finalTotal: {
        type: Number,
        required: true,
        set: (v) => roundToTwoDecimals(v),
    },

    trackingNumber: {
        type: String,
    },

    orderNotes: {
        type: String,
        max: 500,
    },
},
    { timestamps: true });

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ status: 1 });
orderSchema.index({ 'items.productId': 1 });

export const Order = mongoose.model('Order', orderSchema);

export function validateOrder(data) {
    const schema = Joi.object({
        userId: Joi.string().required(),

        items: Joi.array()
            .items(
                Joi.object({
                    productId: Joi.string().required(),
                    quantity: Joi.number().min(1).required(),
                    selectedSize: Joi.string().optional(),
                    selectedColor: Joi.string().optional(),
                    priceAtPurchase: Joi.number().min(0).required(),
                    productSnapshot: Joi.object({
                        name: Joi.string().required(),
                        description: Joi.string().allow('', null),
                        image: Joi.alternatives().try(
                            Joi.string(),
                            Joi.array().items(Joi.string())
                        ),
                        category: Joi.string().required(),
                        brand: Joi.string().required(),
                    }).required(),
                })
            )
            .required(),

        status: Joi.string().valid("pending", "paid", "shipped", "delivered", "cancelled"),

        paymentMethod: Joi.string().valid(
            "cash_on_delivery",
            "credit_card",
            "paypal"
        ).required(),

        shippingAddress: Joi.string().min(3).max(200).required(),

        shippingPrice: Joi.number().min(0).default(0),
        tax: Joi.number().min(0).default(0),
        discount: Joi.number().min(0).default(0),

        totalPrice: Joi.number().min(0).required(),
        finalTotal: Joi.number().min(0).required(),

        trackingNumber: Joi.string().optional(),
        orderNotes: Joi.string().max(500).optional(),
    });

    return schema.validate(data);
}

export function validateOrderStatusUpdate(data) {
    const schema = Joi.object({
        status: Joi.string().valid("pending", "paid", "shipped", "delivered", "cancelled"),
        trackingNumber: Joi.string().optional(),
        orderNotes: Joi.string().max(500).optional(),
    }).min(1); // must update at least one field

    return schema.validate(data);
}
