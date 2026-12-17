import "next-auth/jwt";

import type { DefaultSession } from "next-auth";

import type { AuthTokenError } from "@/auth/refresh-token";

declare module "next-auth" {
    interface User {
        accessToken?: string;
        refreshToken?: string;
        refreshTokenIssuedAt?: number;
        accessTokenExpires?: number;
        username?: string;
        collaboratorId?: string;
        photoObjectId?: string;
        tenantSlug?: string;
        tenantName?: string;
        platformAdmin?: boolean;
        rememberMe?: boolean;
    }
    interface Session {
        accessToken?: string;
        /* Sem refreshToken: ele fica so no JWT do servidor (cookie httpOnly), fora do alcance do navegador (S11). */
        accessTokenExpires?: number;
        tenantSlug?: string;
        tenantName?: string;
        platformAdmin?: boolean;
        /** Login com "Lembrar de mim": não encerra à meia-noite. */
        rememberMe?: boolean;
        error?: AuthTokenError;
        user: DefaultSession["user"] & {
            username?: string;
            collaboratorId?: string;
            photoObjectId?: string;
            /** Derivado do access token (decode), nao armazenado no cookie. */
            permissions?: string[];
        };
    }
}

declare module "next-auth/jwt" {
    interface JWT {
        accessToken?: string;
        refreshToken?: string;
        refreshTokenIssuedAt?: number;
        accessTokenExpires?: number;
        refreshRetryAfter?: number;
        /** Falhas transitórias consecutivas de /auth/refresh (zerado no sucesso). */
        refreshFailureCount?: number;
        error?: AuthTokenError;
        email?: string | null;
        username?: string;
        collaboratorId?: string;
        photoObjectId?: string;
        tenantSlug?: string;
        tenantName?: string;
        platformAdmin?: boolean;
        rememberMe?: boolean;
    }
}
