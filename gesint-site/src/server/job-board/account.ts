import "server-only";

import {cookies} from "next/headers";

import type {TalentApplication, TalentMe} from "@/job-board/types";
import {portalApiBaseUrl} from "@/server/collaborator-portal/tokens";
import {JobBoardApiError, JOBS_UNAVAILABLE, readError, TALENT, talentHeaders} from "@/server/job-board/backend";

/**
 * Conta do candidato no Portal de Vagas. A sessão é um token do gesint-backend guardado em cookie `httpOnly`:
 * o JavaScript da página nunca o vê. Sair encerra a sessão também no backend.
 */

export const TALENT_SESSION_COOKIE = "gesint_vagas_sessao";

export type TalentSession = {
    token: string;
    expiresAt: string;
    fullName: string;
    email: string;
};

/** Token da sessão do candidato, ou `null` sem login. */
export async function readTalentSession(): Promise<string | null> {
    const value = (await cookies()).get(TALENT_SESSION_COOKIE)?.value?.trim();
    return value ? value : null;
}

export function sessionCookie(session: TalentSession) {
    const maxAge = Math.max(0, Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000));
    return {
        name: TALENT_SESSION_COOKIE,
        value: session.token,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        path: "/",
        maxAge,
    };
}

export const clearedSessionCookie = {
    name: TALENT_SESSION_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
};

async function call(path: string, init: RequestInit & {session?: string | null} = {}): Promise<Response> {
    const {session, ...rest} = init;
    const requestHeaders = await talentHeaders(session);
    if (rest.body) requestHeaders.set("Content-Type", "application/json");
    try {
        return await fetch(`${portalApiBaseUrl()}${TALENT}/account${path}`, {...rest, headers: requestHeaders, cache: "no-store"});
    } catch (error) {
        console.error("[vagas] conta", path, error instanceof Error ? error.message : "falha");
        throw new JobBoardApiError(503, JOBS_UNAVAILABLE);
    }
}

/** Troca o ID token do Google (já conferido no backend: assinatura, audiência, e-mail verificado, nonce) por uma sessão. */
export async function loginWithGoogle(idToken: string, nonce: string): Promise<TalentSession> {
    const response = await call("/google", {method: "POST", body: JSON.stringify({idToken, nonce})});
    if (!response.ok) throw new JobBoardApiError(response.status, await readError(response));
    return (await response.json()) as TalentSession;
}

export async function logoutTalent(session: string): Promise<void> {
    await call("/logout", {method: "POST", session}).catch(() => undefined);
}

/** Conta da sessão; `null` quando a sessão terminou (o cookie velho é ignorado). */
export async function fetchMe(session: string): Promise<TalentMe | null> {
    const response = await call("/me", {session});
    if (response.status === 401) return null;
    if (!response.ok) throw new JobBoardApiError(response.status, await readError(response));
    return (await response.json()) as TalentMe;
}

/** Candidaturas em todas as empresas; `null` quando a sessão terminou. */
export async function fetchMyApplications(session: string): Promise<TalentApplication[] | null> {
    const response = await call("/applications", {session});
    if (response.status === 401) return null;
    if (!response.ok) throw new JobBoardApiError(response.status, await readError(response));
    return (await response.json()) as TalentApplication[];
}

async function postAccount(path: string, body: unknown): Promise<Response> {
    const response = await call(path, {method: "POST", body: JSON.stringify(body)});
    if (!response.ok) throw new JobBoardApiError(response.status, await readError(response));
    return response;
}

/** Login por e-mail e senha (conta criada com o código enviado ao e-mail). */
export async function loginWithPassword(email: string, password: string): Promise<TalentSession> {
    return (await (await postAccount("/login", {email, password})).json()) as TalentSession;
}

/** Pede a conta: o backend manda o código ao e-mail. A conta só nasce na confirmação. `company` põe o nome da empresa no e-mail. */
export async function startSignup(fullName: string, email: string, password: string, company: string | null): Promise<void> {
    await postAccount("/signup", {fullName, email, password, company});
}

export async function resendSignupCode(email: string, company: string | null): Promise<void> {
    await postAccount("/signup/resend", {email, company});
}

/** Confirma o código, cria a conta e devolve a sessão. */
export async function confirmSignup(email: string, code: string): Promise<TalentSession> {
    return (await (await postAccount("/signup/confirm", {email, code})).json()) as TalentSession;
}

/** Manda o código para nova senha (mesma resposta exista ou não a conta). */
export async function forgotPassword(email: string, company: string | null): Promise<void> {
    await postAccount("/password/forgot", {email, company});
}

/** Nova senha com o código; encerra as outras sessões e devolve uma nova. */
export async function resetPassword(email: string, code: string, password: string): Promise<TalentSession> {
    return (await (await postAccount("/password/reset", {email, code, password})).json()) as TalentSession;
}

/** Nome da empresa que abriu o login ("para continuar em ..."); `null` quando ela não existe ou está bloqueada. */
export async function fetchCompanyName(company: string): Promise<string | null> {
    const response = await call(`/handoff/target?company=${encodeURIComponent(company)}`);
    if (response.status === 404) return null;
    if (!response.ok) throw new JobBoardApiError(response.status, await readError(response));
    return ((await response.json()) as {companyName: string}).companyName;
}

/**
 * Código de uso único para levar o login à página de carreiras da empresa. Devolve o endereço de volta, montado
 * pelo backend a partir do cadastro da empresa, com o código no fragmento (`#code=`).
 */
export async function createHandoff(
    session: string,
    target: {company: string; next: string; ref: string | null; popup: boolean},
): Promise<string> {
    const response = await call("/handoff", {method: "POST", session, body: JSON.stringify(target)});
    if (!response.ok) throw new JobBoardApiError(response.status, await readError(response));
    return ((await response.json()) as {redirectUrl: string}).redirectUrl;
}
