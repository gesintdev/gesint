import "server-only";

import {NextResponse} from "next/server";

import {siteUrl} from "@/lib/site-url";
import {createHandoff, sessionCookie, type TalentSession} from "@/server/job-board/account";
import {JobBoardApiError, JOBS_UNAVAILABLE} from "@/server/job-board/backend";
import {safeCompany, safeCompanyDestination, safeReturnPath} from "@/server/job-board/google";
import {isSameOrigin} from "@/server/request";

const COMPANY_SIGN_IN = "/vagas/entrar?";

/**
 * Para onde vai quem acabou de entrar com e-mail e senha (ou criou a conta) a partir do portal de uma empresa:
 * direto de volta ao portal dela, já conectado. A pessoa digitou a senha ou o código numa tela com o nome da
 * empresa, então não há confirmação a mais. Qualquer falha cai na tela de confirmação, que tenta de novo.
 */
export async function destinationAfterSignIn(token: string, rawReturnTo: string | null | undefined): Promise<string> {
    const returnTo = safeReturnPath(rawReturnTo);
    if (!returnTo.startsWith(COMPANY_SIGN_IN)) return siteUrl(returnTo);
    const params = new URLSearchParams(returnTo.slice(COMPANY_SIGN_IN.length));
    const company = safeCompany(params.get("empresa"));
    if (!company) return siteUrl(returnTo);
    try {
        const redirectUrl = await createHandoff(token, company, safeCompanyDestination(params.get("destino")));
        if (!redirectUrl) return siteUrl(returnTo);
        const target = new URL(redirectUrl);
        if (!/^https?:$/.test(target.protocol) || target.pathname !== "/careers/portal/retorno") return siteUrl(returnTo);
        return target.toString();
    } catch (error) {
        console.error("[vagas] login na empresa", error instanceof Error ? error.message : "falha");
        return siteUrl(returnTo);
    }
}

/** Resposta de login bem-sucedido: grava o cookie httpOnly e diz ao navegador para onde ir. */
export async function signedIn(session: TalentSession, returnTo: string | null | undefined): Promise<NextResponse> {
    const response = NextResponse.json({redirect: await destinationAfterSignIn(session.token, returnTo)});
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
