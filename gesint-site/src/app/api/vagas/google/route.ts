import {NextResponse} from "next/server";

import {authorizationUrl, encodeAttempt, googleConfigured, newAttempt, OAUTH_COOKIE, OAUTH_COOKIE_PATH} from "@/server/job-board/google";
import {siteUrl} from "@/lib/site-url";

/** Começa o login do candidato: guarda state/PKCE/nonce em cookie curto e manda para o Google. */
export async function GET(request: Request) {
    if (!googleConfigured()) {
        return NextResponse.redirect(siteUrl("/vagas/entrar?erro=indisponivel"), 303);
    }
    const attempt = newAttempt(new URL(request.url).searchParams.get("voltar"));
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
