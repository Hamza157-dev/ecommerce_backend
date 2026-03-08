import mongoose from 'mongoose';
import { getFirebaseAdmin } from '../config/firebase.js';
import { User } from '../models/user.model.js';
import { Notifications, validateNotification } from '../models/notification.model.js';
import { ServiceError } from '../utils/service.error.js';
import { cleanupInvalidTokens } from './external_services/fcmToken.service.js';
import {
    notificationResponse,
    notificationListResponse,
    notificationStatsResponse,
} from '../utils/notification.response.js';

const defaultPage = 1;
const defaultLimit = 20;
const maxLimit = 100;

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

export const NotificationTypes = {
    ORDER_PLACED: 'order_placed',
    PAYMENT_CONFIRMED: 'payment_confirmed',
    ORDER_SHIPPED: 'order_shipped',
    ORDER_DELIVERED: 'order_delivered',
    ORDER_CANCELLED: 'order_cancelled',
    PRODUCT_ORDER_RECEIVED: 'product_order_received',
    PRODUCT_LOW_STOCK: 'product_low_stock',
    PRODUCT_OUT_OF_STOCK: 'product_out_of_stock',
    CUSTOM: 'custom',
};

// -----------------------------------------------------------------------------
// Internal helpers
// -----------------------------------------------------------------------------

function stringifyData(data) {
    if (data == null || typeof data !== 'object') return {};
    return Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, String(v)])
    );
}

function buildOrderMessage(type, orderId) {
    const id = String(orderId);
    const messages = {
        [NotificationTypes.ORDER_PLACED]: { title: 'Order placed', body: `Your order ${id} has been placed successfully.` },
        [NotificationTypes.PAYMENT_CONFIRMED]: { title: 'Payment confirmed', body: `Payment for order ${id} has been confirmed.` },
        [NotificationTypes.ORDER_SHIPPED]: { title: 'Order shipped', body: `Your order ${id} has been shipped.` },
        [NotificationTypes.ORDER_DELIVERED]: { title: 'Order delivered', body: `Your order ${id} has been delivered.` },
        [NotificationTypes.ORDER_CANCELLED]: { title: 'Order cancelled', body: `Your order ${id} has been cancelled.` },
    };
    return messages[type] || { title: 'Order update', body: `There is an update for your order ${id}.` };
}

async function createNotificationRecord(doc) {
    const record = new Notifications(doc);
    await record.save();
    return record;
}

async function updateNotificationRecord(record, status, fcmResponse = null) {
    record.status = status;
    if (fcmResponse != null) record.fcmResponse = fcmResponse;
    await record.save();
}

/**
 * Send FCM multicast, update notification record, and cleanup invalid tokens.
 * @returns {{ success: boolean, successCount: number, failureCount: number }} or null if Firebase not available
 */
async function sendFcmMulticastAndCleanup({ tokens, title, body, data, tokenUserMap, notificationRecord }) {
    const admin = getFirebaseAdmin();
    if (!admin || !tokens.length) return null;

    const message = {
        tokens,
        notification: { title, body },
        data: stringifyData(data),
    };

    const response = await admin.messaging().sendEachForMulticast(message);

    const success = response.successCount > 0;
    const fcmResponse = {
        messageId: `multicast_${response.successCount}_success_${response.failureCount}_failed`,
        success,
        ...(response.failureCount > 0 && response.responses.some((r) => !r.success) && {
            error: `${response.failureCount} token(s) failed`,
        }),
    };
    await updateNotificationRecord(
        notificationRecord,
        success ? 'sent' : 'failed',
        fcmResponse
    );

    if (response.failureCount > 0) {
        await cleanupInvalidTokens(tokenUserMap, response.responses);
    }

    return { success, successCount: response.successCount, failureCount: response.failureCount };
}

// -----------------------------------------------------------------------------
// Order notifications (customer)
// -----------------------------------------------------------------------------

/**
 * Send an order-related notification to a single user. Saves record even when no tokens or FCM unavailable.
 */
export async function sendOrderNotification({ userId, type, orderId, data = {} }) {
    const { title, body } = buildOrderMessage(type, orderId);
    const dataObject = { type, orderId: String(orderId), ...stringifyData(data) };
    let record = null;

    try {
        const user = await User.findById(userId).select('fcmToken');
        const tokens = user?.fcmToken?.length ? user.fcmToken.map(String) : [];

        record = await createNotificationRecord({
            type,
            title,
            body,
            data: dataObject,
            targetAudience: 'specific_users',
            targetUserIds: [userId],
            status: tokens.length ? 'pending' : 'failed',
            ...(tokens.length ? {} : { fcmResponse: { error: 'No FCM tokens for user' } }),
        });

        if (!tokens.length) return null;

        const tokenUserMap = tokens.map((fcmToken) => ({ fcmToken, userId: String(userId) }));
        return sendFcmMulticastAndCleanup({
            tokens,
            title,
            body,
            data: { type, orderId: String(orderId) },
            tokenUserMap,
            notificationRecord: record,
        });
    } catch (err) {
        console.error('[Notification] sendOrderNotification error:', err.message);
        if (record?._id) {
            await updateNotificationRecord(record, 'failed', { error: err.message }).catch(() => {});
        }
        return null;
    }
}

export async function notifyOrderPlaced(userId, orderId, data = {}) {
    return sendOrderNotification({ userId, type: NotificationTypes.ORDER_PLACED, orderId, data });
}
export async function notifyPaymentConfirmed(userId, orderId, data = {}) {
    return sendOrderNotification({ userId, type: NotificationTypes.PAYMENT_CONFIRMED, orderId, data });
}
export async function notifyOrderShipped(userId, orderId, data = {}) {
    return sendOrderNotification({ userId, type: NotificationTypes.ORDER_SHIPPED, orderId, data });
}
export async function notifyOrderDelivered(userId, orderId, data = {}) {
    return sendOrderNotification({ userId, type: NotificationTypes.ORDER_DELIVERED, orderId, data });
}
export async function notifyOrderCancelled(userId, orderId, data = {}) {
    return sendOrderNotification({ userId, type: NotificationTypes.ORDER_CANCELLED, orderId, data });
}

// -----------------------------------------------------------------------------
// Provider notifications
// -----------------------------------------------------------------------------

/**
 * Notify each service provider when an order contains their products.
 * @param {Record<string, { productId: string, productName: string, quantity: number }[]>} ownerProductsMap - ownerId -> items
 * @param {string} orderId - Order ID
 */
export async function notifyServiceProviderOrderReceived(ownerProductsMap, orderId) {
    const orderIdStr = String(orderId);
    const entries = Object.entries(ownerProductsMap);

    for (const [ownerId, products] of entries) {
        let record = null;
        try {
            const user = await User.findById(ownerId).select('fcmToken role');
            if (!user || user.role !== 'service_provider') continue;

            const productList = products.map((p) => `${p.productName} (x${p.quantity})`).join(', ');
            const title = 'New Order Received';
            const body = products.length === 1
                ? `Order #${orderIdStr}: ${productList}`
                : `Order #${orderIdStr}: ${products.length} products - ${productList}`;
            const dataObject = {
                type: NotificationTypes.PRODUCT_ORDER_RECEIVED,
                orderId: orderIdStr,
                productCount: String(products.length),
            };

            const tokens = user.fcmToken?.length ? user.fcmToken.map(String) : [];
            record = await createNotificationRecord({
                type: NotificationTypes.PRODUCT_ORDER_RECEIVED,
                title,
                body,
                data: dataObject,
                targetAudience: 'specific_users',
                targetUserIds: [ownerId],
                status: tokens.length ? 'pending' : 'failed',
                ...(tokens.length ? {} : { fcmResponse: { error: 'No FCM tokens for user' } }),
            });

            if (tokens.length) {
                const tokenUserMap = tokens.map((fcmToken) => ({ fcmToken, userId: String(ownerId) }));
                await sendFcmMulticastAndCleanup({
                    tokens,
                    title,
                    body,
                    data: { type: NotificationTypes.PRODUCT_ORDER_RECEIVED, orderId: orderIdStr },
                    tokenUserMap,
                    notificationRecord: record,
                });
            }
        } catch (err) {
            console.error('[Notification] notifyServiceProviderOrderReceived error:', err.message);
            if (record?._id) {
                await updateNotificationRecord(record, 'failed', { error: err.message }).catch(() => {});
            }
        }
    }
}

export async function notifyServiceProviderLowStock(ownerId, productId, productName, currentStock, threshold) {
    let record = null;
    try {
        const user = await User.findById(ownerId).select('fcmToken role');
        if (!user || user.role !== 'service_provider') return;

        const title = 'Low Stock Alert';
        const body = `${productName} is running low. Current stock: ${currentStock} (threshold: ${threshold})`;
        const dataObject = {
            type: NotificationTypes.PRODUCT_LOW_STOCK,
            productId: String(productId),
            productName,
            currentStock: String(currentStock),
            threshold: String(threshold),
        };

        const tokens = user.fcmToken?.length ? user.fcmToken.map(String) : [];
        record = await createNotificationRecord({
            type: NotificationTypes.PRODUCT_LOW_STOCK,
            title,
            body,
            data: dataObject,
            targetAudience: 'specific_users',
            targetUserIds: [ownerId],
            status: tokens.length ? 'pending' : 'failed',
            ...(tokens.length ? {} : { fcmResponse: { error: 'No FCM tokens for user' } }),
        });

        if (tokens.length) {
            const tokenUserMap = tokens.map((fcmToken) => ({ fcmToken, userId: String(ownerId) }));
            await sendFcmMulticastAndCleanup({
                tokens,
                title,
                body,
                data: { type: NotificationTypes.PRODUCT_LOW_STOCK, productId: String(productId), currentStock: String(currentStock) },
                tokenUserMap,
                notificationRecord: record,
            });
        }
    } catch (err) {
        console.error('[Notification] notifyServiceProviderLowStock error:', err.message);
        if (record?._id) {
            await updateNotificationRecord(record, 'failed', { error: err.message }).catch(() => {});
        }
    }
}

export async function notifyServiceProviderOutOfStock(ownerId, productId, productName) {
    let record = null;
    try {
        const user = await User.findById(ownerId).select('fcmToken role');
        if (!user || user.role !== 'service_provider') return;

        const title = 'Out of Stock Alert';
        const body = `${productName} is out of stock. Please restock to continue selling.`;
        const dataObject = {
            type: NotificationTypes.PRODUCT_OUT_OF_STOCK,
            productId: String(productId),
            productName,
        };

        const tokens = user.fcmToken?.length ? user.fcmToken.map(String) : [];
        record = await createNotificationRecord({
            type: NotificationTypes.PRODUCT_OUT_OF_STOCK,
            title,
            body,
            data: dataObject,
            targetAudience: 'specific_users',
            targetUserIds: [ownerId],
            status: tokens.length ? 'pending' : 'failed',
            ...(tokens.length ? {} : { fcmResponse: { error: 'No FCM tokens for user' } }),
        });

        if (tokens.length) {
            const tokenUserMap = tokens.map((fcmToken) => ({ fcmToken, userId: String(ownerId) }));
            await sendFcmMulticastAndCleanup({
                tokens,
                title,
                body,
                data: { type: NotificationTypes.PRODUCT_OUT_OF_STOCK, productId: String(productId) },
                tokenUserMap,
                notificationRecord: record,
            });
        }
    } catch (err) {
        console.error('[Notification] notifyServiceProviderOutOfStock error:', err.message);
        if (record?._id) {
            await updateNotificationRecord(record, 'failed', { error: err.message }).catch(() => {});
        }
    }
}

// -----------------------------------------------------------------------------
// Custom notification (admin API) – with FCM when configured
// -----------------------------------------------------------------------------

export async function sendCustomNotificationService(data, sentBy) {
    const { error } = validateNotification(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    if (data.targetAudience === 'specific_users') {
        if (!data.targetUserIds?.length) {
            throw new ServiceError('targetUserIds is required when targetAudience is specific_users', 400);
        }
    }

    const type = data.type ?? NotificationTypes.CUSTOM;
    const title = data.title.trim();
    const body = data.body.trim();
    const dataPayload = data.data ?? {};
    const dataObject = stringifyData({ ...dataPayload, type });
    const targetAudience = data.targetAudience ?? 'all_users';
    const targetUserIds = (data.targetUserIds ?? []).map((id) => (typeof id === 'string' && id) ? id : String(id));

    const record = await createNotificationRecord({
        type,
        title,
        body,
        data: dataObject,
        sentBy: sentBy ?? undefined,
        targetAudience,
        targetUserIds,
        status: 'pending',
    });

    const admin = getFirebaseAdmin();
    let fcmResult = null;

    if (admin) {
        try {
            let tokens = [];
            let tokenUserMap = [];

            if (targetAudience === 'all_users') {
                const users = await User.find({ fcmToken: { $exists: true, $ne: [] } }).select('fcmToken _id');
                users.forEach((u) => {
                    (u.fcmToken || []).forEach((t) => {
                        tokens.push(String(t));
                        tokenUserMap.push({ fcmToken: String(t), userId: String(u._id) });
                    });
                });
                const seen = new Set();
                const uniqueTokens = [];
                const uniqueTokenUserMap = [];
                tokens.forEach((t, i) => {
                    if (seen.has(t)) return;
                    seen.add(t);
                    uniqueTokens.push(t);
                    uniqueTokenUserMap.push(tokenUserMap[i]);
                });
                tokens = uniqueTokens;
                tokenUserMap = uniqueTokenUserMap;
            } else {
                const users = await User.find({ _id: { $in: targetUserIds } }).select('fcmToken _id');
                users.forEach((u) => {
                    (u.fcmToken || []).forEach((t) => {
                        tokens.push(String(t));
                        tokenUserMap.push({ fcmToken: String(t), userId: String(u._id) });
                    });
                });
            }

            if (tokens.length) {
                fcmResult = await sendFcmMulticastAndCleanup({
                    tokens,
                    title,
                    body,
                    data: { type, ...dataPayload },
                    tokenUserMap,
                    notificationRecord: record,
                });
            } else {
                await updateNotificationRecord(record, 'failed', { error: 'No FCM tokens found for target users' });
            }
        } catch (err) {
            console.error('[Notification] sendCustomNotificationService FCM error:', err.message);
            await updateNotificationRecord(record, 'failed', { error: err.message }).catch(() => {});
        }
    } else {
        await updateNotificationRecord(record, 'sent');
    }

    const response = notificationResponse(record, 'Notification sent successfully');
    if (fcmResult) {
        response.fcmSent = true;
        response.successCount = fcmResult.successCount;
        response.failureCount = fcmResult.failureCount;
    }
    return response;
}

// -----------------------------------------------------------------------------
// API: list, get by id, stats, my notifications
// -----------------------------------------------------------------------------

export async function getAllNotificationsService(options = {}) {
    const page = parseInt(options.page, 10) || defaultPage;
    const limit = Math.min(parseInt(options.limit, 10) || defaultLimit, maxLimit);
    const skip = (page - 1) * limit;
    const sortBy = options.sortBy || 'createdAt';
    const sortOrder = options.sortOrder === 'asc' ? 1 : -1;

    const [notifications, total] = await Promise.all([
        Notifications.find({})
            .populate({ path: 'sentBy', select: 'name email' })
            .sort({ [sortBy]: sortOrder })
            .skip(skip)
            .limit(limit)
            .lean(),
        Notifications.countDocuments({}),
    ]);

    const pagination = { page, limit, total, totalPages: Math.ceil(total / limit) || 1 };
    return notificationListResponse(notifications, pagination, 'Notifications fetched successfully');
}

export async function getNotificationByIdService(notificationId) {
    const notification = await Notifications.findById(notificationId)
        .populate({ path: 'sentBy', select: 'name email' })
        .lean();
    if (!notification) throw new ServiceError('Notification not found', 404);
    return notificationResponse(notification, 'Notification fetched successfully');
}

export async function getNotificationStatsService() {
    const [total, pending, sent, failed] = await Promise.all([
        Notifications.countDocuments({}),
        Notifications.countDocuments({ status: 'pending' }),
        Notifications.countDocuments({ status: 'sent' }),
        Notifications.countDocuments({ status: 'failed' }),
    ]);
    return notificationStatsResponse({ total, pending, sent, failed }, 'Notification stats fetched successfully');
}

export async function getMyNotificationsService(userId, options = {}) {
    const page = parseInt(options.page, 10) || defaultPage;
    const limit = Math.min(parseInt(options.limit, 10) || defaultLimit, 50);
    const skip = (page - 1) * limit;

    let userObjectId = userId;
    try {
        if (userId && typeof userId === 'string') userObjectId = new mongoose.Types.ObjectId(userId);
    } catch {
        userObjectId = userId;
    }

    const query = {
        status: 'sent',
        $or: [
            { targetAudience: 'all_users' },
            { targetUserIds: userObjectId },
        ],
    };

    const [notifications, total] = await Promise.all([
        Notifications.find(query)
            .select('type title body data createdAt')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Notifications.countDocuments(query),
    ]);

    const pagination = { page, limit, total, totalPages: Math.ceil(total / limit) || 1 };
    return notificationListResponse(notifications, pagination, 'My notifications fetched successfully');
}
