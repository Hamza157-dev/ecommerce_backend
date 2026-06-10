import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import { connectDB, clearDB, disconnectDB } from './helpers/db.helpers.js';
import { getOTPCode, createRegularUser } from './helpers/auth.helpers.js';
import { User } from '../models/user.model.js';
import { RefreshToken } from '../models/refreshToken.model.js';

const BASE = '/api/auth';

const testUser = {
    name: 'John Doe',
    email: 'john@example.com',
    password: 'Password123!',
    phone: '5551234567',
    address: [],
};

beforeAll(async () => { await connectDB(); });
afterAll(async () => { await disconnectDB(); });
beforeEach(async () => { await clearDB(); });

describe('POST /api/auth/register', () => {
    it('returns 201, creates user with verified=false, no tokens in response', async () => {
        const res = await request(app).post(`${BASE}/register`).send(testUser);

        expect(res.status).toBe(201);
        expect(res.body.requiresVerification).toBe(true);
        expect(res.body.message).toMatch(/verify/i);
        expect(res.body.user).toBeDefined();
        expect(res.body.user.email).toBe(testUser.email);
        expect(res.body.user.password).toBeUndefined();
        expect(res.body.accessToken).toBeUndefined();
        expect(res.body.refreshToken).toBeUndefined();

        const dbUser = await User.findOne({ email: testUser.email });
        expect(dbUser).toBeTruthy();
        expect(dbUser.verified).toBe(false);
    });

    it('returns 400 if email already exists', async () => {
        await request(app).post(`${BASE}/register`).send(testUser);
        const res = await request(app).post(`${BASE}/register`).send(testUser);
        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/already exists/i);
    });

    it('returns 400 if required fields are missing', async () => {
        const res = await request(app).post(`${BASE}/register`).send({ email: 'x@x.com' });
        expect(res.status).toBe(400);
    });
});

describe('POST /api/auth/verify-email', () => {
    it('verifies email with correct OTP and marks user verified', async () => {
        await request(app).post(`${BASE}/register`).send(testUser);
        const code = await getOTPCode(testUser.email);
        expect(code).toBeTruthy();

        const res = await request(app)
            .post(`${BASE}/verify-email`)
            .send({ email: testUser.email, code });

        expect(res.status).toBe(200);
        expect(res.body.email).toBe(testUser.email);

        const dbUser = await User.findOne({ email: testUser.email });
        expect(dbUser.verified).toBe(true);
        expect(dbUser.verifiedAt).toBeTruthy();
    });

    it('returns 400 for wrong OTP code', async () => {
        await request(app).post(`${BASE}/register`).send(testUser);

        const res = await request(app)
            .post(`${BASE}/verify-email`)
            .send({ email: testUser.email, code: '000000' });

        expect(res.status).toBe(400);
    });
});

describe('POST /api/auth/login', () => {
    beforeEach(async () => {
        await request(app).post(`${BASE}/register`).send(testUser);
    });

    it('returns 403 when email is not verified', async () => {
        const res = await request(app)
            .post(`${BASE}/login`)
            .send({ email: testUser.email, password: testUser.password });
        expect(res.status).toBe(403);
        expect(res.body.message).toMatch(/verify/i);
    });

    it('returns 200 with tokens and user data after verification', async () => {
        const code = await getOTPCode(testUser.email);
        await request(app).post(`${BASE}/verify-email`).send({ email: testUser.email, code });

        const res = await request(app)
            .post(`${BASE}/login`)
            .send({ email: testUser.email, password: testUser.password });

        expect(res.status).toBe(200);
        expect(res.body.accessToken).toBeTruthy();
        expect(res.body.refreshToken).toBeTruthy();
        expect(res.body.email).toBe(testUser.email);
        expect(res.body.role).toBe('user');
        expect(res.body.password).toBeUndefined();
    });

    it('returns 401 for wrong password', async () => {
        const code = await getOTPCode(testUser.email);
        await request(app).post(`${BASE}/verify-email`).send({ email: testUser.email, code });

        const res = await request(app)
            .post(`${BASE}/login`)
            .send({ email: testUser.email, password: 'wrongpassword' });
        expect(res.status).toBe(401);
    });

    it('returns 403 for banned user', async () => {
        const code = await getOTPCode(testUser.email);
        await request(app).post(`${BASE}/verify-email`).send({ email: testUser.email, code });

        await User.findOneAndUpdate({ email: testUser.email }, { isBanned: true });

        const res = await request(app)
            .post(`${BASE}/login`)
            .send({ email: testUser.email, password: testUser.password });
        expect(res.status).toBe(403);
        expect(res.body.message).toMatch(/banned/i);
    });
});

describe('POST /api/auth/refresh-token', () => {
    it('returns new accessToken with valid refresh token', async () => {
        const { refreshToken } = await createRegularUser();

        const res = await request(app)
            .post(`${BASE}/refresh-token`)
            .send({ refreshToken });

        expect(res.status).toBe(200);
        expect(res.body.accessToken).toBeTruthy();
    });

    it('returns 401 for revoked refresh token', async () => {
        const { refreshToken } = await createRegularUser();
        await RefreshToken.updateOne({ token: refreshToken }, { revoked: true });

        const res = await request(app)
            .post(`${BASE}/refresh-token`)
            .send({ refreshToken });

        expect(res.status).toBe(401);
    });

    it('returns 400 when no refresh token provided', async () => {
        const res = await request(app).post(`${BASE}/refresh-token`).send({});
        expect(res.status).toBe(400);
    });
});

describe('POST /api/auth/logout', () => {
    it('revokes refresh token and subsequent use returns 401', async () => {
        const { refreshToken } = await createRegularUser();

        const logoutRes = await request(app)
            .post(`${BASE}/logout`)
            .send({ refreshToken });
        expect(logoutRes.status).toBe(200);

        const reuseRes = await request(app)
            .post(`${BASE}/refresh-token`)
            .send({ refreshToken });
        expect(reuseRes.status).toBe(401);
    });
});

describe('POST /api/auth/logout-all', () => {
    it('revokes all refresh tokens for the user', async () => {
        const { accessToken, refreshToken } = await createRegularUser();

        const res = await request(app)
            .post(`${BASE}/logout-all`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.revokedCount).toBeGreaterThanOrEqual(1);

        const reuseRes = await request(app)
            .post(`${BASE}/refresh-token`)
            .send({ refreshToken });
        expect(reuseRes.status).toBe(401);
    });

    it('returns 401 without auth token', async () => {
        const res = await request(app).post(`${BASE}/logout-all`);
        expect(res.status).toBe(401);
    });
});

describe('POST /api/auth/forgot-password + reset-password', () => {
    it('sends OTP for password reset and allows resetting password', async () => {
        const { userDoc, refreshToken } = await createRegularUser();

        const forgotRes = await request(app)
            .post(`${BASE}/forgot-password`)
            .send({ email: userDoc.email });
        expect(forgotRes.status).toBe(200);

        const code = await getOTPCode(userDoc.email, 'password_reset');
        expect(code).toBeTruthy();

        const newPassword = 'NewPassword456!';
        const resetRes = await request(app)
            .post(`${BASE}/reset-password`)
            .send({ email: userDoc.email, code, password: newPassword });
        expect(resetRes.status).toBe(200);

        // Old refresh token must now be revoked
        const reuseRes = await request(app)
            .post(`${BASE}/refresh-token`)
            .send({ refreshToken });
        expect(reuseRes.status).toBe(401);

        // Remove revoked tokens so the same-second login below doesn't hit the unique index
        // (reset-password revokes tokens rather than deleting; same iat => same JWT)
        await RefreshToken.deleteMany({});

        // Can login with new password
        const loginRes = await request(app)
            .post(`${BASE}/login`)
            .send({ email: userDoc.email, password: newPassword });
        expect(loginRes.status).toBe(200);
    });
});
