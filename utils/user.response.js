/**
 * Returns a safe user object for API responses (no password, no tokens).
 * Use for profile and admin user listing. For login/register use auth.response.js.
 */
export function userResponse(user, message) {
    if (!user && message) return { message };
    if (!user) return null;
    const doc = user.toObject ? user.toObject() : user;
    const { password, __v, ...rest } = doc;
    return {
        id: rest._id,
        name: rest.name,
        email: rest.email,
        role: rest.role,
        address: rest.address,
        phone: rest.phone,
        isBanned: rest.isBanned,
        verified: rest.verified,
        fcmToken: rest.fcmToken,
        ...(message && { message }),
    };
}

/** Returns an array of user responses. Use for list endpoints. */
export function userListResponse(users, message) {
    if (!Array.isArray(users)) return null;
    const items = users.map((u) => userResponse(u));
    if (message) return { users: items, message };
    return { users: items };
}
