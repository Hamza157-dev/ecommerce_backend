import { requireRoles } from "./auth.js";

export const requireServiceProvider = requireRoles("service_provider");

export const requireAdmin = requireRoles("admin");

export const requireAdminServiceProvider= requireRoles("admin", "service_provider");


