import {
    HR_COOKIE_SECURE,
    HR_REMEMBER_COOKIE_NAME,
    isSessionCookieWrite,
} from "@/auth/cookies";

/** Mesmo prazo de `gesint.security.jwt.remember-me-days` no backend. */
export const REMEMBER_ME_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const LOGIN_CALLBACK_PATH = "/api/auth/callback/credentials";
const SIGN_OUT_PATH = "/api/auth/signout";

/**
 * "Lembrar de mim" decide quanto o cookie de sessão vive no browser.
 *
 * O Auth.js sempre grava o cookie com Expires (maxAge), então ele sobrevivia ao fechar o
 * navegador mesmo sem a opção marcada. Sem "Lembrar de mim" o Expires sai e o cookie passa a
 * ser de sessão do navegador. O backend continua sendo quem encerra de verdade: o refresh token
 * vence à meia-noite ou, lembrado, no fim do prazo.
 *
 * A escolha vem do formulário no login e fica num cookie httpOnly próprio para as gravações
 * seguintes (cada rotação do token regrava o cookie de sessão).
 *
 * Chamar antes do handler do Auth.js: ele consome o corpo da requisição do login.
 */
export async function readRememberMe(request: Request): Promise<boolean> {
    return isLoginRequest(request) ? rememberMeFromForm(request) : rememberMeFromCookie(request);
}

export function applySessionPersistence(request: Request, response: Response, remember: boolean): Response {
    const pathname = new URL(request.url).pathname;
    const isLogin = isLoginRequest(request);
    const isSignOut = request.method === "POST" && pathname === SIGN_OUT_PATH;

    const setCookies = response.headers.getSetCookie();
    const rewritten = remember ? setCookies : setCookies.map(toBrowserSessionCookie);
    const marker = isSignOut ? clearRememberMarker() : isLogin ? rememberMarker(remember) : null;
    const changed = marker !== null || rewritten.some((cookie, index) => cookie !== setCookies[index]);
    if (!changed) {
        return response;
    }

    const headers = new Headers(response.headers);
    // Recoloca um a um: `new Headers` junta vários Set-Cookie num valor só.
    headers.delete("set-cookie");
    for (const cookie of rewritten) {
        headers.append("set-cookie", cookie);
    }
    if (marker) {
        headers.append("set-cookie", marker);
    }
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}

function isLoginRequest(request: Request): boolean {
    return request.method === "POST" && new URL(request.url).pathname === LOGIN_CALLBACK_PATH;
}

async function rememberMeFromForm(request: Request): Promise<boolean> {
    try {
        const form = await request.clone().formData();
        return form.get("rememberMe") === "true";
    } catch {
        return false;
    }
}

function rememberMeFromCookie(request: Request): boolean {
    const header = request.headers.get("cookie") ?? "";
    return header.split(";").some((part) => part.trim() === `${HR_REMEMBER_COOKIE_NAME}=1`);
}

function toBrowserSessionCookie(cookie: string): string {
    if (!isSessionCookieWrite(cookie)) {
        return cookie;
    }
    return cookie
        .split(";")
        .filter((attribute) => !/^\s*(expires|max-age)\s*=/i.test(attribute))
        .join(";");
}

function rememberMarker(remember: boolean): string {
    return remember
        ? markerCookie(`1; Max-Age=${REMEMBER_ME_MAX_AGE_SECONDS}`)
        : clearRememberMarker();
}

function clearRememberMarker(): string {
    return markerCookie("; Max-Age=0");
}

function markerCookie(valueAndLifetime: string): string {
    const secure = HR_COOKIE_SECURE ? "; Secure" : "";
    return `${HR_REMEMBER_COOKIE_NAME}=${valueAndLifetime}; Path=/; HttpOnly; SameSite=Lax${secure}`;
}
