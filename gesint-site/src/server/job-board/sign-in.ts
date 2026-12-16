import "server-only";

import {NextResponse} from "next/server";

import {siteUrl} from "@/lib/site-url";
import {sessionCookie, type TalentSession} from "@/server/job-board/account";
import {JobBoardApiError, JOBS_UNAVAILABLE} from "@/server/job-board/backend";
import {safeReturnPath} from "@/server/job-board/google";
import {isSameOrigin} from "@/server/request";

/** Resposta de login bem-sucedido: grava o cookie httpOnly e diz ao navegador para onde ir. */
export function signedIn(session: TalentSession, returnTo: string | null | undefined): NextResponse {
    const response = NextResponse.json({redirect: siteUrl(safeReturnPath(returnTo))});
    response.cookies.set(sessionCookie(session));
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
}

/**
 * Ações da conta só por `fetch` do próprio site, com `Origin` obrigatório: outro site não consegue entrar, criar
 * conta nem pedir código em nome de quem navega.
 */
export function rejectForeign(request: Request): NextResponse | null {
    if (!request.headers.get("origin") || !isSameOrigin(request)) {
        return NextResponse.json({message: "Origem não permitida."}, {status: 403});
    }
    return null;
}

/** Corpo JSON pequeno e só com texto; o resto é ignorado. */
export async function readFields<K extends string>(request: Request, keys: readonly K[]): Promise<Record<K, string>> {
    const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const out = {} as Record<K, string>;
    for (const key of keys) {
        const value = raw?.[key];
        out[key] = typeof value === "string" ? value.slice(0, 300) : "";
    }
    return out;
}

/** Erro do backend vira mensagem para a tela; o resto vira "indisponível" (sem detalhe interno). */
export function accountError(error: unknown): NextResponse {
    if (error instanceof JobBoardApiError) return NextResponse.json({message: error.message}, {status: error.status});
    console.error("[vagas] conta", error instanceof Error ? error.message : "falha");
    return NextResponse.json({message: JOBS_UNAVAILABLE}, {status: 503});
}
