import mongoose from "mongoose";
import Joi from "joi";

const notificationSchema = new mongoose.Schema({
    type: {
        type: String,
        required: true,
        default: 'custom',
    },
    title: {
        type: String,
        required: true,
        trim: true,
    },
    body: {
        type: String,
        required: true,
        trim: true,
    },
    data: {
        type: Object,
        default: {},
    },
    sentBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: false,
    },
    targetAudience: {
        type: String,
        enum: ['all_users', 'specific_users'],
        default: 'all_users',
    },
    targetUserIds: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    }],
    fcmResponse: {
        messageId: { type: String, required: false },
        success: { type: Boolean, required: false },
        error: { type: String, required: false },
    },
    status: {
        type: String,
        enum: ['pending', 'sent', 'failed'],
        default: 'pending',
    },
},
    { timestamps: true });

notificationSchema.index({ status: 1 });
notificationSchema.index({ status: 1, createdAt: -1 });
notificationSchema.index({ targetAudience: 1, targetUserIds: 1 });
notificationSchema.index({ sentBy: 1, createdAt: -1 });

export const Notifications = mongoose.model('Notifications', notificationSchema);

export function validateNotification(data) {
    const schema = Joi.object({
        type: Joi.string().default('custom'),
        title: Joi.string().required().min(1).max(200),
        body: Joi.string().required().min(1).max(1000),
        data: Joi.object().pattern(Joi.string(), Joi.string()).default({}),
        targetAudience: Joi.string().valid('all_users', 'specific_users').default('all_users'),
        targetUserIds: Joi.array().items(Joi.string()).optional(),
    });

    return schema.validate(data);
}
