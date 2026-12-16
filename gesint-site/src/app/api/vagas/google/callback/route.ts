import {timingSafeEqual} from "node:crypto";

import {cookies} from "next/headers";
import {NextResponse} from "next/server";

import {accountHref, type AccountTarget, readTarget} from "@/account/target";
import {siteUrl} from "@/lib/site-url";
import {loginWithGoogle, sessionCookie} from "@/server/job-board/account";
import {decodeAttempt, exchangeCode, OAUTH_COOKIE, OAUTH_COOKIE_PATH} from "@/server/job-board/google";
import {destinationAfterSignIn} from "@/server/job-board/sign-in";

/**
 * Volta do Google. Confere o `state` com o cookie da ida (impede login forjado por outro site), troca o
 * código pelo ID token com o verificador PKCE e pede a sessão ao gesint-backend, que confere o token e o nonce.
 * Depois segue para o destino guardado na ida: a página do Portal de Vagas ou o portal da empresa.
 */
export async function GET(request: Request) {
    const params = new URL(request.url).searchParams;
    const attempt = decodeAttempt((await cookies()).get(OAUTH_COOKIE)?.value);
    const target: AccountTarget = readTarget(attempt?.target ?? {});
    const state = params.get("state") ?? "";
    const code = params.get("code");

    const fail = (reason: string) => {
        const response = NextResponse.redirect(siteUrl(`${accountHref("/account/login", target)}&erro=${reason}`), 303);
        response.cookies.set({name: OAUTH_COOKIE, value: "", path: OAUTH_COOKIE_PATH, maxAge: 0});
        return response;
    };

    if (params.get("error")) return fail("cancelado");
    if (!attempt || !code || !sameValue(state, attempt.state)) return fail("expirado");

    const idToken = await exchangeCode(code, attempt.verifier);
    if (!idToken) return fail("google");
    let session;
    try {
        session = await loginWithGoogle(idToken, attempt.nonce);
    } catch (error) {
        console.error("[conta] google", error instanceof Error ? error.message : "falha");
        return fail("google");
    }
    let destination: string;
    try {
        destination = await destinationAfterSignIn(session.token, target);
    } catch (error) {
        console.error("[conta] empresa", error instanceof Error ? error.message : "falha");
        // A conta abriu; só a empresa não aceitou agora. A tela mostra a conta para tentar de novo.
        const response = fail("empresa");
        response.cookies.set(sessionCookie(session));
        return response;
    }
    const response = NextResponse.redirect(destination, 303);
    response.headers.set("Referrer-Policy", "no-referrer");
    response.cookies.set(sessionCookie(session));
    response.cookies.set({name: OAUTH_COOKIE, value: "", path: OAUTH_COOKIE_PATH, maxAge: 0});
    return response;
}

function sameValue(a: string, b: string): boolean {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
}
