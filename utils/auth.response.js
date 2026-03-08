/**
 * Returns a safe user object for API responses (no password or internal fields).
 * Includes access + refresh tokens. Use for login, verify-email, reset-password.
 * Optional third arg { accessToken, refreshToken } uses those instead of generating (e.g. when storing refresh token in DB).
 */
export function authResponse(user, message, tokens = {}) {
    if (!user && message) return { message };
    if (!user) return null;
    const doc = user.toObject ? user.toObject() : user;
    const { password, __v, ...rest } = doc;
    const accessToken = tokens.accessToken ?? user.generateAuthToken();
    const refreshToken = tokens.refreshToken ?? user.generateRefreshToken();
    return {
        id: rest._id,
        name: rest.name,
        email: rest.email,
        role: rest.role,
        address: rest.address,
        phone: rest.phone,
        accessToken,
        refreshToken,
        ...(message && { message }),
    };
}

/**
 * Safe user without tokens. Use for registration (user must verify email before getting tokens).
 */
export function authResponseNoTokens(user, message) {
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
        ...(message && { message }),
    };
}
