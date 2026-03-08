import mongoose from 'mongoose';
import Joi from 'joi';
import jwt from 'jsonwebtoken';

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
    },
    password: {
        type: String,
        required: true,
    },
    phone: {
        type: String,
        required: true,
    },
    address: {
        type: [String],
        default: [],
        required: true,
    },
    role: {
        type: String,
        required: true,
        enum: ['admin', 'user' , 'service_provider'],
        default: 'user',
    },
    isBanned: {
        type: Boolean,
        default: false,
    },
    fcmToken: {
        type: [String],
        default: [],
    },
    verified: {
        type: Boolean,
        default: false,
    },
    verifiedAt: {
        type: Date,
        default: null,
    },
}, { timestamps: true });

userSchema.index({ role: 1 });
userSchema.index({ createdAt: -1 });

userSchema.methods.generateAuthToken = function(){
    const token = jwt.sign({_id: this._id , role: this.role, isBanned: this.isBanned }, process.env.JWT_SECRET_KEY, { expiresIn: '15m' });
    return token;
};
userSchema.methods.generateRefreshToken = function () {
    const secret = process.env.JWT_REFRESH_SECRET_KEY || process.env.JWT_SECRET_KEY;
    return jwt.sign({ _id: this._id }, secret, { expiresIn: '7d' });
};

export const User = mongoose.model('User', userSchema);

export function validateUser(user){
    const schema = Joi.object({
        name: Joi.string().required(),
        email: Joi.string().email().required(),
        password: Joi.string().required(),
        phone: Joi.string().required(),
        address: Joi.array().items(Joi.string()).required(),
        role: Joi.string().valid('admin', 'user', 'service_provider'),
    });
    return schema.validate(user);
}

export function validateUserUpdate(user){
    const schema = Joi.object({
        name: Joi.string().optional(),
        email: Joi.string().email().optional(),
        phone: Joi.string().optional(),
        address: Joi.array().items(Joi.string()).optional(),
    });
    return schema.validate(user);
}
export function validateAdminUpdate(user){
    const schema = Joi.object({
        name: Joi.string().optional(),
        email: Joi.string().email().optional(),
        phone: Joi.string().optional(),
        address: Joi.array().items(Joi.string()).optional(),
        role: Joi.string().valid('admin', 'user', 'service_provider').optional(),
        isBanned: Joi.boolean().optional(),
    });
    return schema.validate(user);
}

export function validateLogin(user){
    const schema = Joi.object({
        email: Joi.string().email().required(),
        password: Joi.string().required(),
    });
    return schema.validate(user);
}

export function validateResetPassword(user){
    const schema = Joi.object({
        email: Joi.string().email().required(),
        code: Joi.string().required(),
        password: Joi.string().required(),
    });
    return schema.validate(user);
}
