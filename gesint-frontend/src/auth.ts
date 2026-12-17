import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { readPermissionsFromAccessToken } from "@/auth/access-token-claims";
import { hrAuthCookies } from "@/auth/cookies";
import { isAccessTokenExpired, refreshAccessToken } from "@/auth/refresh-token";
import { REMEMBER_ME_MAX_AGE_SECONDS } from "@/auth/session-persistence";
import { isPathAccessible } from "@/shared/auth/route-permissions";
import { AppException } from "@/shared/exceptions/app.exception";
import { clientIp } from "@/shared/lib/client-ip";
import { serverApiPost, ServerApiUnreachableError } from "@/shared/lib/server-api";
import { buildTenantRequestHeaders } from "@/shared/lib/tenant";

class LoginRejectedError extends CredentialsSignin {
    constructor(code: string) {
        super();
        this.code = code;
    }
}

/** Teto do JWT do Auth.js. Quem encerra antes é o backend: meia-noite, ou o prazo do "Lembrar de mim". */
const SESSION_MAX_AGE_SECONDS = REMEMBER_ME_MAX_AGE_SECONDS;
const SESSION_UPDATE_AGE_SECONDS = 60 * 60;

/** Login/refresh enxuto: identidade + tokens. Resto vem de GET /auth/me. */
class TokenResponse {
    accessToken!: string;
    refreshToken!: string;
    tokenType!: string;
    expiresInSeconds!: number;
    name?: string;
    username?: string;
    email?: string;
    collaboratorId?: string;
    photoObjectId?: string;
    platformAdmin?: boolean;
    tenantSlug?: string;
    tenantName?: string;
}

async function loginAgainstHrApi(
    username: string,
    password: string,
    rememberMe: boolean,
    tenantSlug?: string,
    clientAddress?: string | null,
): Promise<TokenResponse> {
    const result = await serverApiPost(
        "/api/v1/auth/login",
        { username, password, rememberMe },
        {
            ...buildTenantRequestHeaders(tenantSlug),
            // IP de quem tenta entrar: o limite de tentativas do backend conta por IP.
            ...(clientAddress ? { "X-Forwarded-For": clientAddress } : {}),
        },
    );
    if (result.ok) {
        return result.json as TokenResponse;
    }
    const backendCode = (result.json as { code?: unknown } | undefined)?.code;
    if (result.status === 429) {
        throw new LoginRejectedError("AUTH_TOO_MANY_REQUESTS");
    }
    if (result.status === 401 || result.status === 403) {
        throw new LoginRejectedError(typeof backendCode === "string" ? backendCode : "AUTH_INVALID_CREDENTIALS");
    }
    if (result.status === 502 || result.status === 503 || result.status === 504) {
        throw new LoginRejectedError("AUTH_API_UNAVAILABLE");
    }
    console.error("[auth] login HTTP", result.status, result.baseUrl, result.text.slice(0, 200));
    throw new LoginRejectedError(typeof backendCode === "string" ? backendCode : "AUTH_ERROR");
}

export const { handlers, auth, signIn, signOut } = NextAuth({
    cookies: hrAuthCookies,
    providers: [
        Credentials({
            credentials: {
                username: { label: "Usuário", type: "text" },
                password: { label: "Senha", type: "password" },
                tenantSlug: { label: "Tenant", type: "text" },
                rememberMe: { label: "Remember me", type: "text" },
            },
            async authorize(credentials, request) {
                if (!credentials) {
                    return null;
                }
                const tenantSlug = (credentials.tenantSlug as string | undefined)?.trim() || undefined;
                const usernameHint = (credentials.username as string | undefined)?.trim() || "";
                const rememberMe = credentials.rememberMe === "true";
                try {
                    // Login sempre no servidor: os tokens ficam so no cookie httpOnly da sessao (S11).
                    if (!usernameHint || !credentials.password) {
                        return null;
                    }
                    const data = await loginAgainstHrApi(
                        usernameHint,
                        String(credentials.password),
                        rememberMe,
                        tenantSlug,
                        clientIp(request.headers),
                    );
                    const username = data.username ?? usernameHint;
                    const displayName = data.name?.trim() || username;
                    return {
                        id: username,
                        name: displayName,
                        email: data.email,
                        username,
                        collaboratorId: data.collaboratorId,
                        photoObjectId: data.photoObjectId,
                        platformAdmin: data.platformAdmin ?? false,
                        tenantSlug: data.tenantSlug ?? tenantSlug,
                        tenantName: data.tenantName,
                        accessToken: data.accessToken,
                        refreshToken: data.refreshToken,
                        accessTokenExpires: Date.now() + data.expiresInSeconds * 1000,
                        refreshTokenIssuedAt: Date.now(),
                        rememberMe,
                    };
                } catch (err) {
                    const code =
                        err instanceof LoginRejectedError
                            ? err.code
                            : err instanceof ServerApiUnreachableError
                              ? "AUTH_API_UNAVAILABLE"
                              : err instanceof AppException
                                ? err.code
                                : "AUTH_INVALID_CREDENTIALS";
                    console.error("[auth] login failed", {
                        tenantSlug,
                        username: usernameHint,
                        code,
                        error: err instanceof Error ? err.message : err,
                    });
                    throw new LoginRejectedError(code);
                }
            },
        }),
    ],
    session: {
        strategy: "jwt",
        maxAge: SESSION_MAX_AGE_SECONDS,
        updateAge: SESSION_UPDATE_AGE_SECONDS,
    },
    pages: { signIn: "/login" },
    callbacks: {
        authorized({ auth, request }) {
            const { nextUrl } = request;
            const pathname = nextUrl.pathname;
            const isLogin = pathname.startsWith("/login");
            const isPublicAuth =
                pathname.startsWith("/definir-senha") || pathname.startsWith("/esqueci-senha");
            if (isLogin || isPublicAuth) {
                return auth && isLogin ? Response.redirect(new URL("/dashboard", nextUrl)) : true;
            }

            const isPublicCareers = pathname.startsWith("/careers");
            const isPublicPonto = pathname.startsWith("/ponto");
            if (isPublicCareers || isPublicPonto) {
                return true;
            }

            if (!auth) {
                return Response.redirect(new URL("/login", nextUrl));
            }
            // Permissions flat do access token; sistemas contratados / rail ficam no bootstrap (client).
            const granted = readPermissionsFromAccessToken(auth.accessToken);
            if (
                !isPathAccessible(pathname, granted, null, {
                    tenantSlug: auth.tenantSlug,
                    platformAdmin: auth.platformAdmin,
                    contractedSystemKeys: null,
                    skipCommercialFilter: true,
                })
            ) {
                return Response.redirect(new URL("/dashboard", nextUrl));
            }
            return true;
        },
        async jwt({ token, user }) {
            if (user) {
                return {
                    ...token,
                    sub: user.id,
                    name: user.name,
                    email: user.email,
                    username: user.username,
                    collaboratorId: user.collaboratorId,
                    photoObjectId: user.photoObjectId,
                    platformAdmin: user.platformAdmin,
                    tenantSlug: user.tenantSlug,
                    tenantName: user.tenantName,
                    accessToken: user.accessToken,
                    refreshToken: user.refreshToken,
                    refreshTokenIssuedAt: user.refreshTokenIssuedAt,
                    accessTokenExpires: user.accessTokenExpires,
                    rememberMe: user.rememberMe ?? false,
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
            session.tenantSlug = token.tenantSlug as string | undefined;
            session.tenantName = token.tenantName as string | undefined;
            session.platformAdmin = token.platformAdmin as boolean | undefined;
            session.rememberMe = token.rememberMe === true;
            session.error = token.error as typeof session.error;
            if (session.user) {
                session.user.name = (token.name as string | undefined) ?? session.user.name;
                session.user.email = (token.email as string | undefined) ?? session.user.email;
                session.user.username = token.username as string | undefined;
                session.user.collaboratorId = token.collaboratorId as string | undefined;
                session.user.photoObjectId = token.photoObjectId as string | undefined;
                session.user.permissions = readPermissionsFromAccessToken(token.accessToken);
            }

            if (token.error) {
                session.accessToken = undefined;
            }
            return session;
        },
    },
    trustHost: true,
});
