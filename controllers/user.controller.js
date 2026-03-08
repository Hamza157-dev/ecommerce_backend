import {
    getAllUsersService,
    getUserByIdService,
    deleteUserService,
    updateUserService,
    updateUserByIdService,
    addFcmTokenService,
    getUserService,
} from '../services/user.services.js';

export async function getUser(req, res, next) {
    try {
        const result = await getUserService(req.user._id);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getAllUsers(req, res, next) {
    try {
        const result = await getAllUsersService();
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getUserById(req, res, next) {
    try {
        const result = await getUserByIdService(req.params.userId);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function deleteUser(req, res, next) {
    try {
        const result = await deleteUserService(req.params.userId);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function updateUserById(req, res, next) {
    try {
        const result = await updateUserByIdService(req.params.userId, req.body);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function updateUser(req, res, next) {
    try {
        const result = await updateUserService(req.user._id, req.body);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function addFcmToken(req, res, next) {
    try {
        const result = await addFcmTokenService(req.user._id, req.body.fcmToken);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}
