import "server-only";

import {NextResponse} from "next/server";

import {type AccountTarget, readTarget, TARGET_KEYS, siteDestination} from "@/account/target";
import {siteUrl} from "@/lib/site-url";
import {createHandoff, sessionCookie, type TalentSession} from "@/server/job-board/account";
import {JobBoardApiError, JOBS_UNAVAILABLE} from "@/server/job-board/backend";
import {isSameOrigin} from "@/server/request";

/**
 * Para onde ir com a conta já aberta: a página do Portal de Vagas ou, quando o login foi pedido pela página de
 * carreiras de uma empresa, o portal dela com o código de uso único.
 */
export async function destinationAfterSignIn(session: string, target: AccountTarget): Promise<string> {
    if (target.kind === "site") return siteUrl(siteDestination(target));
    return createHandoff(session, target);
}

/** Resposta de login bem-sucedido: grava o cookie httpOnly e diz ao navegador para onde ir. */
export async function signedIn(session: TalentSession, target: AccountTarget): Promise<NextResponse> {
    let redirect: string;
    try {
        redirect = await destinationAfterSignIn(session.token, target);
    } catch (error) {
        // A conta abriu, mas a empresa não aceita o login agora: fica a sessão do site e a mensagem.
        const response = accountError(error);
        response.cookies.set(sessionCookie(session));
        return response;
    }
    const response = NextResponse.json({redirect});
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

/** Corpo JSON pequeno e só com texto; o resto é ignorado. O destino do login vem junto e já sai conferido. */
export async function readFields<K extends string>(
    request: Request,
    keys: readonly K[],
): Promise<Record<K, string> & {target: AccountTarget}> {
    const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const text = (key: string) => {
        const value = raw?.[key];
        return typeof value === "string" ? value.slice(0, 900) : "";
    };
    const out = {} as Record<K, string>;
    for (const key of keys) out[key] = text(key).slice(0, 300);
    const target = readTarget(Object.fromEntries(TARGET_KEYS.map((key) => [key, text(key)])));
    return {...out, target};
}

/** Empresa do destino, para o e-mail do código levar o nome dela. */
export function targetCompany(target: AccountTarget): string | null {
    return target.kind === "company" ? target.company : null;
}

/** Erro do backend vira mensagem para a tela; o resto vira "indisponível" (sem detalhe interno). */
export function accountError(error: unknown): NextResponse {
    if (error instanceof JobBoardApiError) return NextResponse.json({message: error.message}, {status: error.status});
    console.error("[conta]", error instanceof Error ? error.message : "falha");
    return NextResponse.json({message: JOBS_UNAVAILABLE}, {status: 503});
}
