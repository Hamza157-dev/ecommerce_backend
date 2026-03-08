import { User } from '../../models/user.model.js';

/** FCM error codes that mean the token is invalid and should be removed from the user. */
const REMOVABLE_TOKEN_ERROR_CODES = [
    'messaging/invalid-registration-token',
    'messaging/registration-token-not-registered',
    'messaging/invalid-argument',
];

/**
 * Returns true if the FCM response error indicates the token should be removed.
 * @param {{ code?: string }} error - response.error from sendEachForMulticast
 */
function shouldRemoveToken(error) {
    if (!error?.code) return false;
    const code = String(error.code).toLowerCase();
    return REMOVABLE_TOKEN_ERROR_CODES.some((c) => code.includes(c) || code.endsWith(c.replace('messaging/', '')));
}

/**
 * Removes invalid FCM tokens from User documents based on multicast response.
 * Call this after sendEachForMulticast when response.failureCount > 0.
 *
 * @param {{ fcmToken: string, userId: string }[]} tokenUserMap - Same order as tokens passed to send
 * @param {{ success: boolean, error?: { code: string } }[]} responses - response.responses from sendEachForMulticast
 */
export async function cleanupInvalidTokens(tokenUserMap, responses) {
    if (!Array.isArray(tokenUserMap) || !Array.isArray(responses) || tokenUserMap.length !== responses.length) {
        return;
    }

    const tokensToRemoveByUser = new Map();

    responses.forEach((r, i) => {
        if (!r.success && shouldRemoveToken(r.error)) {
            const entry = tokenUserMap[i];
            if (entry?.userId && entry?.fcmToken) {
                const userId = String(entry.userId);
                if (!tokensToRemoveByUser.has(userId)) {
                    tokensToRemoveByUser.set(userId, []);
                }
                tokensToRemoveByUser.get(userId).push(entry.fcmToken);
            }
        }
    });

    await Promise.all(
        Array.from(tokensToRemoveByUser.entries()).map(([userId, tokens]) =>
            User.findByIdAndUpdate(userId, { $pullAll: { fcmToken: tokens } })
        )
    );
}
