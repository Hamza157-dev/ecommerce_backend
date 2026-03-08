import mongoose from 'mongoose';
import { randomInt } from 'crypto';

const otpSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        index: true,
    },
    code: {
        type: String,
        required: true,
    },
    expiresAt: {
        type: Date,
        required: true,
    },
    purpose: {
        type: String,
        required: true,
        enum: ['email_verification', 'password_reset'],
        default: 'email_verification',
    },
    verified: {
        type: Boolean,
        default: false,
    },
    attempts: {
        type: Number,
        default: 0,
    },
});

otpSchema.index({ email: 1, purpose: 1 });
otpSchema.index({ email: 1, purpose: 1, verified: 1 });
otpSchema.index({ expiresAt: 1 });

export const OTP = mongoose.model('OTP', otpSchema);

export const generateOTP = () => {
    return randomInt(100000, 999999).toString(); // 6-digit code (100000-999999)
};

