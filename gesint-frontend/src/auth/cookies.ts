const secureCookies = process.env.NODE_ENV === "production";
const cookiePrefix = secureCookies ? "__Secure-gesint-hr" : "gesint-hr";

export const HR_SESSION_COOKIE_NAME = `${cookiePrefix}.authjs.session-token`;

/** Marca o login feito com "Lembrar de mim". Sem ele o cookie de sessão morre com o navegador. */
export const HR_REMEMBER_COOKIE_NAME = `${cookiePrefix}.remember`;

export const HR_COOKIE_SECURE = secureCookies;

/**
 * `Set-Cookie` que grava o cookie de sessão (único ou chunks `.0`, `.1`, ... quando o JWT
 * passa de 4KB). Valor vazio é remoção (logout / token corrompido) e não conta como escrita.
 */
export function isSessionCookieWrite(cookie: string): boolean {
    const [pair] = cookie.split(";");
    const separator = pair.indexOf("=");
    if (separator < 0) {
        return false;
    }
    const name = pair.slice(0, separator).trim();
    if (name !== HR_SESSION_COOKIE_NAME && !name.startsWith(`${HR_SESSION_COOKIE_NAME}.`)) {
        return false;
    }
    return pair.slice(separator + 1).trim().length > 0;
}

export const hrAuthCookies = {
    sessionToken: {
        name: HR_SESSION_COOKIE_NAME,
        options: {
            httpOnly: true,
            sameSite: "lax" as const,
            path: "/",
            secure: secureCookies,
        },
    },
    callbackUrl: {
        name: `${cookiePrefix}.authjs.callback-url`,
        options: {
            httpOnly: true,
            sameSite: "lax" as const,
            path: "/",
            secure: secureCookies,
        },
    },
    csrfToken: {
        name: `${cookiePrefix}.authjs.csrf-token`,
        options: {
            httpOnly: true,
            sameSite: "lax" as const,
            path: "/",
            secure: secureCookies,
        },
    },
};
