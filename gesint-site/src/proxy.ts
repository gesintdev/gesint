import {NextResponse, type NextRequest} from "next/server";

import {
    PORTAL_ACCESS_COOKIE,
    PORTAL_COOKIES,
    PORTAL_REFRESH_COOKIE,
    PORTAL_TENANT_COOKIE,
    portalApiBaseUrl,
    portalSessionCookies,
    type PortalTokenResponse,
} from "@/server/collaborator-portal/tokens";

/**
 * Sessão do Portal do Colaborador. O access token do backend dura minutos e Server Components não gravam
 * cookie: quando ele vence, a renovação acontece aqui, antes da página ou do handler, e os cookies novos
 * valem já nesta requisição e voltam para o navegador.
 */
export async function proxy(request: NextRequest) {
    const isApi = request.nextUrl.pathname.startsWith("/api/");
    const isEntry = isEntryPath(request.nextUrl.pathname);
    if (request.cookies.has(PORTAL_ACCESS_COOKIE)) return NextResponse.next();

    const refreshToken = request.cookies.get(PORTAL_REFRESH_COOKIE)?.value;
    if (!refreshToken) return isApi || isEntry ? NextResponse.next() : toLogin(request);

    const tokens = await refreshOnce(refreshToken, request);
    // Backend fora do ar: o aparelho continua conectado; a página mostra que o sistema está indisponível.
    if (tokens === "unavailable") return NextResponse.next();
    if (tokens === "invalid") {
        const response = isApi || isEntry ? NextResponse.next() : toLogin(request);
        for (const name of PORTAL_COOKIES) response.cookies.delete(name);
        return response;
    }

    const cookies = portalSessionCookies(tokens);
    for (const cookie of cookies) request.cookies.set(cookie.name, cookie.value);
    const response = NextResponse.next({request: {headers: request.headers}});
    for (const cookie of cookies) response.cookies.set(cookie);
    return response;
}

export const config = {
    matcher: ["/colaborador/:path*", "/colaborador", "/api/colaborador/:path*"],
};

function isEntryPath(pathname: string): boolean {
    return pathname.startsWith("/colaborador/entrar") || pathname.startsWith("/colaborador/primeiro-acesso");
}

function toLogin(request: NextRequest): NextResponse {
    return NextResponse.redirect(new URL("/colaborador/entrar", request.url));
}

/**
 * O refresh do backend é rotativo e reusar um token antigo derruba a sessão. Navegação e prefetch chegam
 * juntos com o mesmo cookie: a primeira requisição renova e as outras (inclusive as que saíram do
 * navegador antes do cookie novo chegar) recebem o mesmo resultado por alguns segundos.
 */
const REUSE_WINDOW_MS = 60_000;
type RefreshResult = PortalTokenResponse | "invalid" | "unavailable";
const inFlight = new Map<string, {promise: Promise<RefreshResult>; at: number}>();

function refreshOnce(refreshToken: string, request: NextRequest): Promise<RefreshResult> {
    const now = Date.now();
    for (const [key, entry] of inFlight) if (now - entry.at > REUSE_WINDOW_MS) inFlight.delete(key);
    const cached = inFlight.get(refreshToken);
    if (cached) return cached.promise;
    const promise = refresh(refreshToken, request);
    inFlight.set(refreshToken, {promise, at: now});
    return promise;
}

async function refresh(refreshToken: string, request: NextRequest): Promise<RefreshResult> {
    const headers: Record<string, string> = {"Content-Type": "application/json"};
    const tenant = request.cookies.get(PORTAL_TENANT_COOKIE)?.value;
    if (tenant) headers["X-Tenant-Slug"] = tenant;
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
    if (ip) headers["X-Forwarded-For"] = ip;
    try {
        const response = await fetch(`${portalApiBaseUrl()}/api/v1/public/collaborator-portal/auth/refresh`, {
            method: "POST",
            headers,
            body: JSON.stringify({refreshToken}),
            cache: "no-store",
        });
        if (response.status >= 400 && response.status < 500 && response.status !== 429) return "invalid";
        if (!response.ok) return "unavailable";
        return (await response.json()) as PortalTokenResponse;
    } catch (error) {
        console.error("[colaborador] renovação da sessão", error);
        return "unavailable";
    }
}
