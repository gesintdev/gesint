export const ADMIN_SECURE_COOKIES = process.env.NODE_ENV === "production";
export const ADMIN_COOKIE_PREFIX = ADMIN_SECURE_COOKIES ? "__Secure-gesint-admin" : "gesint-admin";

/** Cookie httpOnly da sessão: as rotas de servidor leem o refresh token dele (S11). */
export const ADMIN_SESSION_COOKIE_NAME = `${ADMIN_COOKIE_PREFIX}.authjs.session-token`;
