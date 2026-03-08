import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';

// Authentication middleware:
// - Reads JWT from Authorization: Bearer <token> OR x-auth-token header
// - Verifies it with JWT_SECRET_KEY
// - Loads the latest user from MongoDB
// - Attaches a safe user object to req.user
export const auth = async (req, res, next) => {
    try {
        const authHeader = req.header('Authorization');
        const bearerToken = authHeader && authHeader.startsWith('Bearer ')
            ? authHeader.substring(7)
            : null;

        const token = bearerToken || req.header('x-auth-token');

        if (!token) {
            return res.status(401).json({ message: 'Access denied. No token provided.' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);

        // IMPORTANT:
        // We load the user from DB here instead of trusting only the token payload.
        // This makes sure we always see the most up-to-date role / ban state.
        const user = await User.findById(decoded._id).select('email role isBanned');

        if (!user) {
            return res.status(401).json({ message: 'Invalid token user.' });
        }

        if (user.isBanned) {
            return res.status(403).json({ message: 'Your account is banned. Please contact support.' });
        }

        req.user = {
            _id: user._id.toString(),
            email: user.email,
            role: user.role,
            isBanned: user.isBanned,
        };

        next();
    } catch (err) {
        console.error('Auth middleware error:', err.message);
        return res.status(401).json({ message: 'Invalid or expired token.' });
    }
};

// Generic role-based authorization helper:
// Example usage:
//   router.post('/admin-only', auth, requireRoles('admin'), handler);
export const requireRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Forbidden. Insufficient role.' });
        }
        next();
    };
};

