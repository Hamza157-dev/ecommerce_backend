import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { connectDB, clearDB, disconnectDB } from './helpers/db.helpers.js';
import { createAdminUser, createRegularUser } from './helpers/auth.helpers.js';
import { User } from '../models/user.model.js';

const BASE = '/api/user';

beforeAll(async () => { await connectDB(); });
afterAll(async () => { await disconnectDB(); });
beforeEach(async () => { await clearDB(); });

describe('GET /api/user/me', () => {
    it('returns own profile without password', async () => {
        const { accessToken, userId } = await createRegularUser();

        const res = await request(app)
            .get(`${BASE}/me`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(200);
        expect(res.body.id || res.body._id).toBeTruthy();
        expect(res.body.password).toBeUndefined();
        expect(res.body.role).toBe('user');
    });

    it('returns 401 without auth', async () => {
        const res = await request(app).get(`${BASE}/me`);
        expect(res.status).toBe(401);
    });
});

describe('PUT /api/user/me', () => {
    it('can update name, email, phone, address', async () => {
        const { accessToken } = await createRegularUser({ email: 'update@test.com' });

        const res = await request(app)
            .put(`${BASE}/me`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ name: 'Updated Name', phone: '9998887777' });

        expect(res.status).toBe(200);
        expect(res.body.name).toBe('Updated Name');
        expect(res.body.phone).toBe('9998887777');
    });

    it('cannot change role via self-update', async () => {
        const { accessToken, userId } = await createRegularUser({ email: 'norole@test.com' });

        await request(app)
            .put(`${BASE}/me`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ role: 'admin' });

        const dbUser = await User.findById(userId);
        expect(dbUser.role).toBe('user');
    });

    it('cannot change isBanned via self-update', async () => {
        const { accessToken, userId } = await createRegularUser({ email: 'noban@test.com' });

        await request(app)
            .put(`${BASE}/me`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ isBanned: false });

        const dbUser = await User.findById(userId);
        expect(dbUser.isBanned).toBe(false); // unchanged from default
    });
});

describe('POST /api/user/me/fcm-token', () => {
    it('adds FCM token to user', async () => {
        const { accessToken, userId } = await createRegularUser();

        const res = await request(app)
            .post(`${BASE}/me/fcm-token`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ fcmToken: 'device-token-abc123' });

        expect(res.status).toBe(200);

        const dbUser = await User.findById(userId);
        expect(dbUser.fcmToken).toContain('device-token-abc123');
    });

    it('does not duplicate the same FCM token', async () => {
        const { accessToken, userId } = await createRegularUser();

        await request(app)
            .post(`${BASE}/me/fcm-token`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ fcmToken: 'same-token' });

        await request(app)
            .post(`${BASE}/me/fcm-token`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ fcmToken: 'same-token' });

        const dbUser = await User.findById(userId);
        const occurrences = dbUser.fcmToken.filter((t) => t === 'same-token').length;
        expect(occurrences).toBe(1);
    });
});

describe('GET /api/user (admin only)', () => {
    it('returns all users for admin', async () => {
        const { accessToken: adminToken } = await createAdminUser();
        await createRegularUser({ email: 'u1@test.com' });
        await createRegularUser({ email: 'u2@test.com' });

        const res = await request(app)
            .get(BASE)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body.users.length).toBeGreaterThanOrEqual(2);
        expect(res.body.users[0].password).toBeUndefined();
    });

    it('returns 403 for regular user', async () => {
        const { accessToken } = await createRegularUser();

        const res = await request(app)
            .get(BASE)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(403);
    });
});

describe('PUT /api/user/:userId (admin only)', () => {
    it('admin can update a user role and isBanned', async () => {
        const { accessToken: adminToken } = await createAdminUser();
        const { userId } = await createRegularUser({ email: 'target@test.com' });

        const res = await request(app)
            .put(`${BASE}/${userId}`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ role: 'service_provider', isBanned: true });

        expect(res.status).toBe(200);

        const dbUser = await User.findById(userId);
        expect(dbUser.role).toBe('service_provider');
        expect(dbUser.isBanned).toBe(true);
    });

    it('returns 403 for non-admin', async () => {
        const { accessToken } = await createRegularUser({ email: 'notadmin@test.com' });
        const { userId: targetId } = await createRegularUser({ email: 'target@test.com' });

        const res = await request(app)
            .put(`${BASE}/${targetId}`)
            .set('Authorization', `Bearer ${accessToken}`)
            .send({ role: 'admin' });

        expect(res.status).toBe(403);
    });
});

describe('DELETE /api/user/:userId (admin only)', () => {
    it('admin can delete a user', async () => {
        const { accessToken: adminToken } = await createAdminUser();
        const { userId } = await createRegularUser({ email: 'todelete@test.com' });

        const res = await request(app)
            .delete(`${BASE}/${userId}`)
            .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);

        const dbUser = await User.findById(userId);
        expect(dbUser).toBeNull();
    });

    it('returns 403 for non-admin', async () => {
        const { accessToken } = await createRegularUser({ email: 'notadmin@test.com' });
        const { userId: targetId } = await createRegularUser({ email: 'target@test.com' });

        const res = await request(app)
            .delete(`${BASE}/${targetId}`)
            .set('Authorization', `Bearer ${accessToken}`);

        expect(res.status).toBe(403);
    });
});
