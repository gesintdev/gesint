import {timingSafeEqual} from "node:crypto";

import {cookies} from "next/headers";
import {NextResponse} from "next/server";

import {siteUrl} from "@/lib/site-url";
import {loginWithGoogle, sessionCookie} from "@/server/job-board/account";
import {decodeAttempt, exchangeCode, OAUTH_COOKIE, OAUTH_COOKIE_PATH} from "@/server/job-board/google";

/**
 * Volta do Google. Confere o `state` com o cookie da ida (impede login forjado por outro site), troca o
 * código pelo ID token com o verificador PKCE e pede a sessão ao gesint-backend, que confere o token e o nonce.
 */
export async function GET(request: Request) {
    const params = new URL(request.url).searchParams;
    const attempt = decodeAttempt((await cookies()).get(OAUTH_COOKIE)?.value);
    const state = params.get("state") ?? "";
    const code = params.get("code");

    const fail = (reason: string) => {
        const response = NextResponse.redirect(siteUrl(`/vagas/entrar?erro=${reason}`), 303);
        response.cookies.set({name: OAUTH_COOKIE, value: "", path: OAUTH_COOKIE_PATH, maxAge: 0});
        return response;
    };

    if (params.get("error")) return fail("cancelado");
    if (!attempt || !code || !sameValue(state, attempt.state)) return fail("expirado");

    const idToken = await exchangeCode(code, attempt.verifier);
    if (!idToken) return fail("google");
    try {
        const session = await loginWithGoogle(idToken, attempt.nonce);
        const response = NextResponse.redirect(siteUrl(attempt.next), 303);
        response.cookies.set(sessionCookie(session));
        response.cookies.set({name: OAUTH_COOKIE, value: "", path: OAUTH_COOKIE_PATH, maxAge: 0});
        return response;
    } catch (error) {
        console.error("[vagas] login", error instanceof Error ? error.message : "falha");
        return fail("google");
    }
}

function sameValue(a: string, b: string): boolean {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
}
