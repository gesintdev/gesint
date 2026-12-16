/**
 * Cookies da sessão do Portal do Colaborador. Separados do cookie do hub (`gesint_hub_session`):
 * o colaborador não é usuário do site. Sem `server-only` porque o `proxy.ts` também os usa.
 */

export const PORTAL_ACCESS_COOKIE = "gesint_cp_access";
export const PORTAL_REFRESH_COOKIE = "gesint_cp_refresh";
/** Empresa da sessão (`tenantSlug` devolvido no login), enviada em `X-Tenant-Slug` nas demais chamadas. */
export const PORTAL_TENANT_COOKIE = "gesint_cp_tenant";

/** Resposta de login, primeiro acesso e renovação do `gesint-backend`. */
export type PortalTokenResponse = {
    accessToken: string;
    refreshToken: string;
    tokenType: string;
    expiresInSeconds: number;
    refreshExpiresAt: string;
    tenantSlug: string | null;
    companyName: string | null;
    collaboratorName: string | null;
};

type CookieOptions = {
    name: string;
    value: string;
    httpOnly: true;
    secure: boolean;
    sameSite: "lax";
    path: "/";
    maxAge: number;
};

/** Margem para renovar o access token antes de ele vencer no backend. */
const ACCESS_SAFETY_SECONDS = 30;

function base(name: string, value: string, maxAge: number): CookieOptions {
    return {
        name,
        value,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: Math.max(0, Math.floor(maxAge)),
    };
}

/** Os três cookies de uma sessão nova ou renovada. O refresh vive até o fim da sessão do aparelho (90 dias). */
export function portalSessionCookies(tokens: PortalTokenResponse): CookieOptions[] {
    const refreshSeconds = (new Date(tokens.refreshExpiresAt).getTime() - Date.now()) / 1000;
    return [
        base(PORTAL_ACCESS_COOKIE, tokens.accessToken, tokens.expiresInSeconds - ACCESS_SAFETY_SECONDS),
        base(PORTAL_REFRESH_COOKIE, tokens.refreshToken, refreshSeconds),
        base(PORTAL_TENANT_COOKIE, tokens.tenantSlug ?? "", refreshSeconds),
    ];
}

export const PORTAL_COOKIES = [PORTAL_ACCESS_COOKIE, PORTAL_REFRESH_COOKIE, PORTAL_TENANT_COOKIE] as const;

/** Endereço do `gesint-backend` visto pelo servidor do site. */
export function portalApiBaseUrl(): string {
    return (process.env.API_INTERNAL_URL?.trim() || "http://localhost:8081").replace(/\/$/, "");
}
