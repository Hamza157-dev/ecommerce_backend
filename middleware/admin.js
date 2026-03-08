import { requireRoles } from './auth.js';

// Simple alias middleware for admin-only routes.
// You can also use requireRoles('admin') directly, but this keeps
// the intent very explicit when reading the routes.
export const admin = requireRoles('admin');

export default admin;

