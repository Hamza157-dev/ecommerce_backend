import { User, validateUserUpdate, validateAdminUpdate } from '../models/user.model.js';
import { ServiceError } from '../utils/service.error.js';
import { userResponse, userListResponse } from '../utils/user.response.js';

/** Current user profile (no tokens). */
export async function getUserService(userId) {
    const user = await User.findById(userId);
    if (!user) throw new ServiceError('User not found', 404);
    return userResponse(user, 'Profile fetched successfully');
}

export async function getAllUsersService() {
    const users = await User.find().sort({ createdAt: -1 });
    return userListResponse(users, 'Users fetched successfully');
}

export async function getUserByIdService(id) {
    const user = await User.findById(id);
    if (!user) throw new ServiceError('User not found', 404);
    return userResponse(user, 'User fetched successfully');
}

export async function updateUserService(id, data) {
    const { error } = validateUserUpdate(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const allowed = {};
    if (data.name !== undefined) allowed.name = data.name;
    if (data.email !== undefined) allowed.email = data.email.toLowerCase().trim();
    if (data.phone !== undefined) allowed.phone = data.phone;
    if (data.address !== undefined) allowed.address = data.address;

    const user = await User.findByIdAndUpdate(
        id,
        { $set: allowed },
        { new: true }
    );
    if (!user) throw new ServiceError('User not found', 404);
    return userResponse(user, 'Profile updated successfully');
}

/** Admin: update any user by id (can set role, isBanned, etc.). */
export async function updateUserByIdService(id, data) {
    const { error } = validateAdminUpdate(data);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const allowed = {};
    if (data.name !== undefined) allowed.name = data.name;
    if (data.email !== undefined) allowed.email = data.email.toLowerCase().trim();
    if (data.phone !== undefined) allowed.phone = data.phone;
    if (data.address !== undefined) allowed.address = data.address;
    if (data.role !== undefined) allowed.role = data.role;
    if (data.isBanned !== undefined) allowed.isBanned = data.isBanned;

    const user = await User.findByIdAndUpdate(
        id,
        { $set: allowed },
        { new: true }
    );
    if (!user) throw new ServiceError('User not found', 404);
    return userResponse(user, 'User updated successfully');
}

export async function deleteUserService(id) {
    const user = await User.findByIdAndDelete(id);
    if (!user) throw new ServiceError('User not found', 404);
    return userResponse(null, 'User deleted successfully');
}

export async function addFcmTokenService(userId, fcmToken) {
    if (!fcmToken || typeof fcmToken !== 'string') {
        throw new ServiceError('Valid fcmToken is required', 400);
    }
    const user = await User.findByIdAndUpdate(
        userId,
        { $addToSet: { fcmToken: fcmToken.trim() } },
        { new: true }
    );
    if (!user) throw new ServiceError('User not found', 404);
    return userResponse(null, 'FCM token added successfully');
}
