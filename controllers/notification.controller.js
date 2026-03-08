import { getAllNotificationsService, getNotificationByIdService, sendCustomNotificationService, getNotificationStatsService ,getMyNotificationsService} from '../services/notification.services.js';

export async function getAllNotifications(req, res, next) {
    try {
        const result = await getAllNotificationsService();
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getNotificationById(req, res, next) {
    try {
        const result = await getNotificationByIdService(req.params.id);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function sendCustomNotification(req, res, next) {
    try {
        const result = await sendCustomNotificationService(req.body, req.user?._id);
        res.status(201).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getNotificationStats(req, res, next) {
    try {
        const result = await getNotificationStatsService();
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getMyNotifications(req, res, next) {
    try {
        const result = await getMyNotificationsService(req.user._id);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}