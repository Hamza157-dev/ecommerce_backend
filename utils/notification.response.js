/**
 * Safe notification object for API responses.
 */
export function notificationResponse(notification, message) {
    if (!notification && message) return { message };
    if (!notification) return null;
    const doc = notification.toObject ? notification.toObject() : notification;
    const { __v, ...rest } = doc;
    return {
        id: rest._id,
        type: rest.type,
        title: rest.title,
        body: rest.body,
        data: rest.data ?? {},
        sentBy: rest.sentBy,
        targetAudience: rest.targetAudience,
        targetUserIds: rest.targetUserIds,
        status: rest.status,
        createdAt: rest.createdAt,
        updatedAt: rest.updatedAt,
        ...(message && { message }),
    };
}

/** List of notifications with optional pagination. */
export function notificationListResponse(notifications, pagination, message) {
    if (!Array.isArray(notifications)) return null;
    const items = notifications.map((n) => {
        const doc = n.toObject ? n.toObject() : { ...n };
        const { __v, _id, ...rest } = doc;
        return { id: _id ?? n._id, ...rest };
    });
    const payload = pagination ? { notifications: items, pagination } : { notifications: items };
    if (message) payload.message = message;
    return payload;
}

/** Stats shape for admin dashboard. */
export function notificationStatsResponse(stats, message) {
    const payload = { ...stats };
    if (message) payload.message = message;
    return payload;
}
