import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { ADMIN_COOKIE_PREFIX, ADMIN_SECURE_COOKIES, ADMIN_SESSION_COOKIE_NAME } from "@/auth/cookies";
import { isAccessTokenExpired, refreshAccessToken } from "@/auth/refresh-token";
import { ADMIN_API_UNAVAILABLE } from "@/shared/lib/admin-api-unavailable";
import { setAuthToken } from "@/shared/lib/api.client";
import { clientIp } from "@/shared/lib/client-ip";

class TokenResponse {
    accessToken!: string;
    refreshToken!: string;
    tokenType!: string;
    expiresInSeconds!: number;
    username?: string;
    email?: string;
}

/** Candidatos de Admin API no server (Auth.js / refresh). */
function resolveAdminApiBaseUrlCandidates(): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of [
        process.env.ADMIN_API_INTERNAL_URL,
        process.env.NEXT_PUBLIC_ADMIN_API_URL,
        "http://localhost:8082",
    ]) {
        const url = raw?.trim().replace(/\/$/, "");
        if (!url || seen.has(url)) continue;
        seen.add(url);
        out.push(url);
    }
    return out;
}

/** Recusa de login com código para a tela (`result.code` do `signIn`). */
class AdminLoginRejectedError extends CredentialsSignin {
    constructor(code: string) {
        super();
        this.code = code;
    }
}

/**
 * Login na Admin API feito no servidor (S11): os tokens ficam só no cookie httpOnly da sessão.
 * Tenta a URL interna Docker e, se não responder, a FQDN pública com TLS lab (NODE_TLS_REJECT_UNAUTHORIZED=0).
 * Resposta 4xx da API decide na hora; só quando nenhuma base responde, ou todas dão 5xx, é "fora do ar".
 */
async function loginAgainstAdminApi(
    username: string,
    password: string,
    clientAddress: string | null,
): Promise<TokenResponse> {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
    const errors: string[] = [];
    for (const baseUrl of resolveAdminApiBaseUrlCandidates()) {
        try {
            const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                    // IP de quem tenta entrar: o limite de tentativas do backend conta por IP.
                    ...(clientAddress ? { "X-Forwarded-For": clientAddress } : {}),
                },
                body: JSON.stringify({ username, password }),
                cache: "no-store",
            });
            if (response.ok) {
                return (await response.json()) as TokenResponse;
            }
            if (response.status >= 500) {
                errors.push(`${baseUrl} → HTTP ${response.status}`);
                continue;
            }
            throw new AdminLoginRejectedError(
                response.status === 429 ? "AUTH_TOO_MANY_REQUESTS" : "AUTH_INVALID_CREDENTIALS",
            );
        } catch (error) {
            if (error instanceof AdminLoginRejectedError) {
                throw error;
            }
            errors.push(`${baseUrl} → ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    console.error("[gesint-admin auth] Admin API indisponível:", errors.join(" | "));
    throw new AdminLoginRejectedError(ADMIN_API_UNAVAILABLE);
}

const secureCookies = ADMIN_SECURE_COOKIES;
const cookiePrefix = ADMIN_COOKIE_PREFIX;
const adminAuthCookies = {
    sessionToken: {
        name: ADMIN_SESSION_COOKIE_NAME,
        options: {
            httpOnly: true,
            sameSite: "lax" as const,
            path: "/",
            secure: secureCookies,
        },
    },
    callbackUrl: {
        name: `${cookiePrefix}.authjs.callback-url`,
        options: {
            httpOnly: true,
            sameSite: "lax" as const,
            path: "/",
            secure: secureCookies,
        },
    },
    csrfToken: {
        name: `${cookiePrefix}.authjs.csrf-token`,
        options: {
            httpOnly: true,
            sameSite: "lax" as const,
            path: "/",
            secure: secureCookies,
        },
    },
};
export const { handlers, auth, signIn, signOut } = NextAuth({
    cookies: adminAuthCookies,
    providers: [
        Credentials({
            credentials: {
                username: { label: "Usuário", type: "text" },
                password: { label: "Senha", type: "password" },
            },
            async authorize(credentials, request) {
                if (!credentials) {
                    return null;
                }
                const username = credentials.username ? String(credentials.username).trim() : "";
                // Login sempre no servidor: tokens vindos do navegador não são aceitos (S11).
                if (!username || !credentials.password) {
                    return null;
                }
                try {
                    const data = await loginAgainstAdminApi(
                        username,
                        String(credentials.password),
                        clientIp(request.headers),
                    );
                    const id = username || data.username || "admin";
                    setAuthToken(data.accessToken);
                    return {
                        id,
                        name: data.username ?? id,
                        email: data.email,
                        accessToken: data.accessToken,
                        refreshToken: data.refreshToken,
                        accessTokenExpires: Date.now() + data.expiresInSeconds * 1000,
                    };
                } catch (error) {
                    if (error instanceof AdminLoginRejectedError) {
                        throw error;
                    }
                    console.error("[gesint-admin auth] login failed:", error);
                    throw new AdminLoginRejectedError(ADMIN_API_UNAVAILABLE);
                }
            },
        }),
    ],
    session: { strategy: "jwt" },
    pages: { signIn: "/login" },
    callbacks: {
        authorized({ auth, request: { nextUrl } }) {
            const pathname = nextUrl.pathname;
            const isLogin = pathname.startsWith("/login");
            const isPublicAuth =
                pathname.startsWith("/definir-senha") || pathname.startsWith("/esqueci-senha");
            const isDocs = pathname.startsWith("/docs");

            if (isLogin || isPublicAuth) {
                return auth && isLogin ? Response.redirect(new URL("/clients/list", nextUrl)) : true;
            }

            // Docs: nao redireciona para login — o layout chama notFound() sem sessão.
            if (isDocs) {
                return true;
            }

            return !!auth;
        },
        async jwt({ token, user }) {
            if (user) {
                return {
                    ...token,
                    sub: user.id,
                    name: user.name,
                    email: user.email,
                    accessToken: user.accessToken,
                    refreshToken: user.refreshToken,
                    accessTokenExpires: user.accessTokenExpires,
                    error: undefined,
                };
            }

            if (!isAccessTokenExpired(token)) {
                return token;
            }
            return refreshAccessToken(token);
        },
        async session({ session, token }) {
            session.accessToken = token.accessToken as string | undefined;
            session.accessTokenExpires = token.accessTokenExpires as number | undefined;
            session.error = token.error as typeof session.error;
            if (session.user) {
                session.user.name = (token.name as string | undefined) ?? session.user.name;
                session.user.email = (token.email as string | undefined) ?? session.user.email;
            }

            if (token.error) {
                session.accessToken = undefined;
            }
            return session;
        },
    },
    trustHost: true,
});
