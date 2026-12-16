import {NextResponse} from "next/server";

import {accountHref, readTarget} from "@/account/target";
import {siteUrl} from "@/lib/site-url";
import {authorizationUrl, encodeAttempt, googleConfigured, newAttempt, OAUTH_COOKIE, OAUTH_COOKIE_PATH} from "@/server/job-board/google";

/**
 * Começa o login com Google: guarda state/PKCE/nonce e o destino (Portal de Vagas ou empresa) em cookie curto e
 * manda para o Google.
 */
export async function GET(request: Request) {
    const target = readTarget(new URL(request.url).searchParams);
    if (!googleConfigured()) {
        return NextResponse.redirect(siteUrl(`${accountHref("/account/login", target)}&erro=indisponivel`), 303);
    }
    const attempt = newAttempt(target);
    const response = NextResponse.redirect(authorizationUrl(attempt), 303);
    response.cookies.set({
        name: OAUTH_COOKIE,
        value: encodeAttempt(attempt),
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: OAUTH_COOKIE_PATH,
        maxAge: 600,
    });
    return response;
}
