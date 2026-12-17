import "server-only";

import type { JWT } from "next-auth/jwt";
import { getToken } from "next-auth/jwt";

import { ADMIN_SESSION_COOKIE_NAME } from "@/auth/cookies";

/**
 * JWT da sessão lido no servidor, direto do cookie httpOnly. É o único lugar com o refresh token: a sessão que o
 * navegador lê (`/api/auth/session`, `useSession`) não o traz (S11).
 */
export async function readServerSessionToken(request: Request): Promise<JWT | null> {
    return getToken({
        req: request,
        secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
        cookieName: ADMIN_SESSION_COOKIE_NAME,
        salt: ADMIN_SESSION_COOKIE_NAME,
    });
}
