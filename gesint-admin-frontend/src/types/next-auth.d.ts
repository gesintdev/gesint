import "next-auth";
import "next-auth/jwt";

import type { AuthTokenError } from "@/auth/refresh-token";
declare module "next-auth" {
    interface User {
        accessToken?: string;
        refreshToken?: string;
        accessTokenExpires?: number;
    }
    interface Session {
        accessToken?: string;
        /* Sem refreshToken: ele fica so no JWT do servidor (cookie httpOnly), fora do alcance do navegador (S11). */
        accessTokenExpires?: number;
        error?: AuthTokenError;
    }
}

declare module "next-auth/jwt" {
    interface JWT {
        accessToken?: string;
        refreshToken?: string;
        accessTokenExpires?: number;
        refreshRetryAfter?: number;
        error?: AuthTokenError;
        email?: string | null;
    }
}
