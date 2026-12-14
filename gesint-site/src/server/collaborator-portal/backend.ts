import "server-only";

import {cookies, headers} from "next/headers";
import {NextResponse} from "next/server";

import {
    PORTAL_ACCESS_COOKIE,
    PORTAL_COOKIES,
    PORTAL_TENANT_COOKIE,
    portalApiBaseUrl,
    portalSessionCookies,
    type PortalTokenResponse,
} from "@/server/collaborator-portal/tokens";

/** Erro devolvido pelo `gesint-backend` (ou pela falta dele), com a mensagem já em português. */
export class PortalApiError extends Error {
    constructor(
        readonly status: number,
        message: string,
    ) {
        super(message);
    }
}

export const PORTAL_UNAVAILABLE = "O portal está indisponível agora. Tente de novo em instantes.";
const SESSION_ENDED = "Sua sessão terminou. Entre de novo.";

type PortalRequest = {
    method?: "GET" | "POST" | "PUT" | "DELETE";
    /** JSON, ou `FormData` para envio com arquivo (o fetch define o multipart). */
    body?: unknown;
    /** Código da empresa no login e no primeiro acesso; nas demais chamadas vem do cookie da sessão. */
    tenant?: string;
    /** Rotas sem token (`/api/v1/public/collaborator-portal`). */
    anonymous?: boolean;
};

/** IP real do colaborador, repassado ao backend para o limite de tentativas por IP. */
async function clientIp(): Promise<string | null> {
    const incoming = await headers();
    return incoming.get("x-forwarded-for")?.split(",")[0]?.trim() || incoming.get("x-real-ip");
}

async function requestHeaders(request: PortalRequest): Promise<Headers> {
    const jar = await cookies();
    const result = new Headers({Accept: "application/json"});
    if (request.body !== undefined && !(request.body instanceof FormData)) result.set("Content-Type", "application/json");
    const tenant = request.tenant ?? jar.get(PORTAL_TENANT_COOKIE)?.value;
    if (tenant) result.set("X-Tenant-Slug", tenant);
    const ip = await clientIp();
    if (ip) result.set("X-Forwarded-For", ip);
    if (!request.anonymous) {
        const token = jar.get(PORTAL_ACCESS_COOKIE)?.value;
        if (!token) throw new PortalApiError(401, SESSION_ENDED);
        result.set("Authorization", `Bearer ${token}`);
    }
    return result;
}

async function errorMessage(response: Response): Promise<string> {
    try {
        const body = (await response.json()) as {message?: string; detail?: string};
        if (body.message) return body.message;
        if (body.detail) return body.detail;
    } catch {
        // corpo vazio ou não JSON
    }
    if (response.status === 401) return SESSION_ENDED;
    if (response.status === 429) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
    return PORTAL_UNAVAILABLE;
}

function encodeBody(body: unknown): BodyInit | undefined {
    if (body === undefined) return undefined;
    return body instanceof FormData ? body : JSON.stringify(body);
}

/** Resposta crua do backend (para PDF e outros arquivos). Lança `PortalApiError` em erro. */
export async function portalFetchRaw(path: string, request: PortalRequest = {}): Promise<Response> {
    let response: Response;
    try {
        response = await fetch(`${portalApiBaseUrl()}${path}`, {
            method: request.method ?? "GET",
            headers: await requestHeaders(request),
            body: encodeBody(request.body),
            cache: "no-store",
        });
    } catch (error) {
        console.error("[colaborador]", path, error);
        throw new PortalApiError(503, PORTAL_UNAVAILABLE);
    }
    if (!response.ok) throw new PortalApiError(response.status, await errorMessage(response));
    return response;
}

/** Chamada JSON ao backend. `204` devolve `undefined`. */
export async function portalFetch<T>(path: string, request: PortalRequest = {}): Promise<T> {
    const response = await portalFetchRaw(path, request);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
}

/** Grava a sessão nova nos cookies (só em Route Handler). */
export async function storePortalSession(tokens: PortalTokenResponse): Promise<void> {
    const jar = await cookies();
    for (const cookie of portalSessionCookies(tokens)) jar.set(cookie);
}

export async function clearPortalSession(): Promise<void> {
    const jar = await cookies();
    for (const name of PORTAL_COOKIES) jar.delete(name);
}

/** Resposta de erro padrão dos Route Handlers do portal. Sessão encerrada também limpa os cookies. */
export async function portalFailure(error: unknown): Promise<NextResponse> {
    if (error instanceof PortalApiError) {
        if (error.status === 401) await clearPortalSession();
        return NextResponse.json({message: error.message}, {status: error.status});
    }
    console.error("[colaborador]", error);
    return NextResponse.json({message: PORTAL_UNAVAILABLE}, {status: 503});
}
