// Shared by the proxy (which cannot import server-only code) and the session code.
export const ADMIN_COOKIE = process.env.NODE_ENV === "production" ? "__Host-coal_admin" : "coal_admin";
export const ADMIN_HOME = "/admin";
export const ADMIN_LOGIN = "/admin/login";
