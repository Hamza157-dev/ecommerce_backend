import { OTP, generateOTP } from '../../models/otp.model.js';
import { ServiceError } from '../../utils/service.error.js';
import { sendOTPEmail } from './email.service.js';

/**
 * Rate limiting: Maximum 3 OTP requests per email per 15 minutes
 */
const RATE_LIMIT_WINDOW = 15 * 60 * 1000; // 15 minutes in milliseconds
const MAX_OTP_REQUESTS = 3;

/**
 * Check if email has exceeded rate limit for OTP requests
 */
const checkRateLimit = async (email) => {
    const fifteenMinutesAgo = new Date(Date.now() - RATE_LIMIT_WINDOW);

    const recentOTPs = await OTP.countDocuments({
        email: email.toLowerCase(),
        createdAt: { $gte: fifteenMinutesAgo },
        purpose: 'email_verification',
    });

    if (recentOTPs >= MAX_OTP_REQUESTS) {
        throw new ServiceError(
            'Too many OTP requests. Please wait 15 minutes before requesting a new code.',
            429
        );
    }
};

/**
 * Invalidate any existing unverified OTPs for an email
 */
const invalidateExistingOTPs = async (email, purpose = 'email_verification') => {
    await OTP.updateMany(
        {
            email: email.toLowerCase(),
            purpose,
            $or: [{ verified: false }, { verified: { $exists: false } }],
        },
        { verified: true } // Mark as "used" by invalidating
    );
};

/**
 * Generate and send OTP for email verification
 * 
 * @param {string} email - User email
 * @param {string} purpose - 'email_verification' or 'password_reset'
 * @returns {Promise<{code: string, expiresAt: Date}>} - Returns OTP details (code only in development)
 */
export const generateAndSendOTP = async (email, purpose = 'email_verification') => {
    const normalizedEmail = email.toLowerCase().trim();

    // Check rate limit
    await checkRateLimit(normalizedEmail);

    // Invalidate any existing unverified OTPs for this email
    await invalidateExistingOTPs(normalizedEmail, purpose);

    // Generate 6-digit OTP
    const code = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

    // Save OTP to database
    const otpRecord = new OTP({
        email: normalizedEmail,
        code,
        expiresAt,
        purpose,
    });
    await otpRecord.save();

    // Send OTP via email
    try {
        await sendOTPEmail(normalizedEmail, code, purpose);
    } catch (emailError) {
        console.error('[OTP] Failed to send email:', emailError.message);
        // Don't fail the request if email fails - OTP is still saved
        // In production, you might want to handle this differently
    }

    // In development, return the code for testing
    // In production, never return the code
    return {
        message: 'OTP has been sent to your email',
        code: process.env.NODE_ENV === 'development' ? code : undefined,
        expiresIn: '10 minutes',
    };
};

/**
 * Verify OTP code
 * 
 * @param {string} email - User email
 * @param {string} code - OTP code to verify
 * @param {string} purpose - 'email_verification' or 'password_reset'
 * @returns {Promise<boolean>} - Returns true if OTP is valid
 */
export const verifyOTP = async (email, code, purpose = 'email_verification') => {
    const normalizedEmail = email.toLowerCase().trim();
    const trimmedCode = String(code).trim();

    // Find valid OTP
    const otpRecord = await OTP.findOne({
        email: normalizedEmail,
        code: trimmedCode,
        purpose,
        $or: [{ verified: false }, { verified: { $exists: false } }],
        expiresAt: { $gt: new Date() }, // Not expired
    });

    if (!otpRecord) {
        // Check if OTP exists but is expired or already verified
        const existingOTP = await OTP.findOne({
            email: normalizedEmail,
            code: trimmedCode,
            purpose,
        });

        if (existingOTP) {
            if (existingOTP.verified) {
                throw new ServiceError('This OTP has already been used', 400);
            }
            if (existingOTP.expiresAt < new Date()) {
                throw new ServiceError('OTP has expired. Please request a new one.', 400);
            }
        }

        // Check attempt limit
        const recentOTP = await OTP.findOne({
            email: normalizedEmail,
            purpose,
            $or: [{ verified: false }, { verified: { $exists: false } }],
        }).sort({ createdAt: -1 });

        if (recentOTP && (recentOTP.attempts || 0) >= 5) {
            throw new ServiceError(
                'Maximum verification attempts exceeded. Please request a new OTP.',
                400
            );
        }

        // Increment attempts if OTP record exists
        if (recentOTP) {
            recentOTP.attempts = (recentOTP.attempts || 0) + 1;
            await recentOTP.save();
        }

        throw new ServiceError('Invalid OTP code', 400);
    }

    // Check if attempts exceeded
    if ((otpRecord.attempts || 0) >= 5) {
        throw new ServiceError(
            'Maximum verification attempts exceeded. Please request a new OTP.',
            400
        );
    }

    // Verify OTP
    otpRecord.verified = true;
    otpRecord.attempts = (otpRecord.attempts || 0) + 1;
    await otpRecord.save();

    return true;
};

/**
 * Resend OTP - generates a new OTP and sends it
 */
export const resendOTP = async (email, purpose = 'email_verification') => {
    return await generateAndSendOTP(email, purpose);
};
