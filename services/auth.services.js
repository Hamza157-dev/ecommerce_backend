import { User, validateUser, validateLogin, validateResetPassword } from '../models/user.model.js';
import { RefreshToken } from '../models/refreshToken.model.js';
import bcrypt from 'bcrypt';
import { authResponse, authResponseNoTokens } from '../utils/auth.response.js';
import { ServiceError } from '../utils/service.error.js';
import { generateAndSendOTP, verifyOTP, resendOTP } from './external_services/otp.service.js';
import jwt from 'jsonwebtoken';

const REFRESH_TOKEN_DAYS = 7;

function getRefreshSecret() {
    return process.env.JWT_REFRESH_SECRET_KEY || process.env.JWT_SECRET_KEY;
}

function refreshTokenExpiresAt() {
    const d = new Date();
    d.setDate(d.getDate() + REFRESH_TOKEN_DAYS);
    return d;
}

export async function registerUserService(data) {
    const { error } = validateUser(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const email = data.email.toLowerCase().trim();
    const existingUser = await User.findOne({ email });
    if (existingUser) throw new ServiceError('User already exists', 400);

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(data.password, salt);

    const newUser = new User({
        name: data.name,
        email,
        password: hashedPassword,
        phone: data.phone,
        address: data.address ?? [],
        role: 'user',
        verified: false,
    });
    await newUser.save();

    try {
        await generateAndSendOTP(email, 'email_verification');
    } catch (otpError) {
        console.error('[Registration] Failed to send OTP:', otpError.message);
    }

    return {
        user: authResponseNoTokens(newUser),
        message: 'Registration successful. Please verify your email with the OTP code sent to your inbox.',
        requiresVerification: true,
    };
}

export async function loginUserService(data) {
    const { error } = validateLogin(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const email = data.email.toLowerCase().trim();
    const user = await User.findOne({ email });
    if (!user) throw new ServiceError('Invalid email or password', 401);

    const validPassword = await bcrypt.compare(data.password, user.password);
    if (!validPassword) throw new ServiceError('Invalid email or password', 401);

    if (!user.verified) {
        throw new ServiceError('Please verify your email address before logging in. Check your inbox for the OTP code.', 403);
    }

    if (user.isBanned) {
        throw new ServiceError('Your account is banned. Please contact support.', 403);
    }

    const accessToken = user.generateAuthToken();
    const refreshToken = user.generateRefreshToken();
    const expiresAt = refreshTokenExpiresAt();

    await RefreshToken.create({
        userId: user._id,
        token: refreshToken,
        expiresAt,
    });

    return authResponse(user, 'User logged in successfully', { accessToken, refreshToken });
}

export async function verifyEmailService(data) {
    const { email, code } = data;
    await verifyOTP(email, code, 'email_verification');
    const user = await User.findOne({ email: data.email.toLowerCase().trim() });
    if (!user) throw new ServiceError('User not found', 404);
    user.verified = true;
    user.verifiedAt = new Date();
    await user.save();
    return authResponse(user, 'Email verified successfully');
}

export async function resendOTPService(data) {
    const { email } = data;
    await resendOTP(email.toLowerCase().trim(), 'email_verification');
    return { message: 'OTP has been resent to your email' };
}

export async function forgotPasswordService(data) {
    const { email } = data;
    await generateAndSendOTP(email.toLowerCase().trim(), 'password_reset');
    return { message: 'OTP has been sent to your email' };
}

export async function resetPasswordService(data) {
    const { email, code, password } = data;
    const { error } = validateResetPassword(data);
    if (error) throw new ServiceError(error.details[0].message, 400);
    await verifyOTP(email, code, 'password_reset');
    const user = await User.findOne({ email: data.email.toLowerCase().trim() });
    if (!user) throw new ServiceError('User not found', 404);
    user.password = await bcrypt.hash(password, 10);
    await user.save();

    await RefreshToken.updateMany(
        { userId: user._id, revoked: false },
        { revoked: true, revokedAt: new Date() }
    );

    return authResponse(user, 'Password reset successfully');
}

export async function refreshTokenService(data) {
    const { refreshToken } = data;
    if (!refreshToken) throw new ServiceError('Refresh token is required', 400);

    try {
        const secret = getRefreshSecret();
        const decoded = jwt.verify(refreshToken, secret);

        const storedToken = await RefreshToken.findOne({
            token: refreshToken,
            userId: decoded._id,
            revoked: false,
        });
        if (!storedToken) throw new ServiceError('Invalid or revoked refresh token', 401);
        if (new Date() > storedToken.expiresAt) throw new ServiceError('Refresh token has expired', 401);

        const user = await User.findById(decoded._id);
        if (!user) throw new ServiceError('User not found', 401);
        if (user.isBanned) throw new ServiceError('Your account is banned. Please contact support.', 403);

        const newAccessToken = user.generateAuthToken();
        return { accessToken: newAccessToken };
    } catch (err) {
        if (err instanceof jwt.JsonWebTokenError) throw new ServiceError('Invalid refresh token', 401);
        if (err instanceof jwt.TokenExpiredError) throw new ServiceError('Refresh token has expired', 401);
        throw err;
    }
}

export async function revokeRefreshTokenService(refreshToken) {
    if (!refreshToken) throw new ServiceError('Refresh token is required', 400);

    const result = await RefreshToken.updateOne(
        { token: refreshToken, revoked: false },
        { revoked: true, revokedAt: new Date() }
    );
    if (result.matchedCount === 0) {
        throw new ServiceError('Refresh token not found or already revoked', 404);
    }
    return { message: 'Token revoked successfully' };
}

export async function revokeAllUserRefreshTokensService(userId) {
    const result = await RefreshToken.updateMany(
        { userId, revoked: false },
        { revoked: true, revokedAt: new Date() }
    );
    return {
        message: 'All refresh tokens revoked successfully',
        revokedCount: result.modifiedCount,
    };
}
