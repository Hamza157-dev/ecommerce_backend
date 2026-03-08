import { ServiceError } from '../utils/service.error.js';
import mongoose from 'mongoose';

/**
 * Central error handler. Maps known errors to status codes and messages;
 * logs unexpected errors and returns a safe 500 response.
 */
export function errorHandler(err, req, res, next) {
    let status = 500;
    let message = err.message || 'Internal server error';

    if (err instanceof ServiceError) {
        status = err.statusCode;
        message = err.message;
    } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
        status = 401;
        message = err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';
    } else if (err instanceof mongoose.Error.CastError) {
        status = 400;
        message = 'Invalid id or parameter';
    } else if (err instanceof mongoose.Error.ValidationError) {
        status = 400;
        message = Object.values(err.errors)
            .map((e) => e.message)
            .join('; ') || 'Validation failed';
    } else if (err.statusCode && err.statusCode >= 400 && err.statusCode < 600) {
        status = err.statusCode;
    }

    if (status >= 500) {
        console.error('[Error]', err.message || err);
        if (process.env.NODE_ENV !== 'production') {
            console.error(err.stack);
        }
    }

    res.status(status).json({ message });
}
