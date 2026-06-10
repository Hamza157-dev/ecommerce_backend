import request from 'supertest';
import bcrypt from 'bcrypt';
import { OTP } from '../../models/otp.model.js';
import { User } from '../../models/user.model.js';
import { RefreshToken } from '../../models/refreshToken.model.js';

/** Get the latest unverified OTP code for an email from the DB. */
export async function getOTPCode(email, purpose = 'email_verification') {
    const otp = await OTP.findOne({
        email: email.toLowerCase(),
        purpose,
        verified: false,
    }).sort({ createdAt: -1 });
    return otp?.code ?? null;
}

/** Register a new user via the API. Returns the raw supertest response. */
export async function registerUser(app, userData) {
    return request(app).post('/api/auth/register').send(userData);
}

/**
 * Create a fully verified user via API (register + verify-email + login).
 * Returns { accessToken, refreshToken, userId, user (response body) }.
 */
export async function createVerifiedUser(app, userData) {
    await request(app).post('/api/auth/register').send(userData);
    const code = await getOTPCode(userData.email);
    await request(app).post('/api/auth/verify-email').send({ email: userData.email, code });
    const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: userData.email, password: userData.password });

    return {
        accessToken: loginRes.body.accessToken,
        refreshToken: loginRes.body.refreshToken,
        userId: loginRes.body.id?.toString(),
        user: loginRes.body,
    };
}

/**
 * Create an admin user directly in the DB (bypasses registration flow).
 * Returns { accessToken, refreshToken, userId, userDoc }.
 */
export async function createAdminUser(userData = {}) {
    const email = (userData.email || 'admin@test.com').toLowerCase();
    const password = userData.password || 'Admin1234!';
    const hash = await bcrypt.hash(password, 10);

    const userDoc = await User.create({
        name: userData.name || 'Admin User',
        email,
        password: hash,
        phone: userData.phone || '0000000000',
        role: 'admin',
        verified: true,
        verifiedAt: new Date(),
    });

    const accessToken = userDoc.generateAuthToken();
    const refreshToken = userDoc.generateRefreshToken();
    await RefreshToken.create({
        userId: userDoc._id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    return { accessToken, refreshToken, userId: userDoc._id.toString(), userDoc };
}

/**
 * Create a service_provider user directly in the DB.
 * Returns { accessToken, userId, userDoc }.
 */
export async function createServiceProviderUser(userData = {}) {
    const email = (userData.email || 'provider@test.com').toLowerCase();
    const password = userData.password || 'Provider1234!';
    const hash = await bcrypt.hash(password, 10);

    const userDoc = await User.create({
        name: userData.name || 'Service Provider',
        email,
        password: hash,
        phone: userData.phone || '1111111111',
        role: 'service_provider',
        verified: true,
        verifiedAt: new Date(),
    });

    const accessToken = userDoc.generateAuthToken();
    return { accessToken, userId: userDoc._id.toString(), userDoc };
}

/**
 * Create a regular user directly in the DB.
 * Returns { accessToken, refreshToken, userId, userDoc }.
 */
export async function createRegularUser(userData = {}) {
    const email = (userData.email || 'user@test.com').toLowerCase();
    const password = userData.password || 'User1234!';
    const hash = await bcrypt.hash(password, 10);

    const userDoc = await User.create({
        name: userData.name || 'Regular User',
        email,
        password: hash,
        phone: userData.phone || '2222222222',
        role: 'user',
        verified: true,
        verifiedAt: new Date(),
    });

    const accessToken = userDoc.generateAuthToken();
    const refreshToken = userDoc.generateRefreshToken();
    await RefreshToken.create({
        userId: userDoc._id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    return { accessToken, refreshToken, userId: userDoc._id.toString(), userDoc };
}
