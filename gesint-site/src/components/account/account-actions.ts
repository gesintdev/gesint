import {type AccountTarget, targetFields} from "@/account/target";

/** Chamada às ações da conta Gesint (Route Handlers `/api/account/*` do próprio site). Nunca lança: devolve a mensagem. */
export type AccountResult = {ok: true; redirect?: string} | {ok: false; message: string};

export async function accountAction(path: string, body: Record<string, string>, target: AccountTarget): Promise<AccountResult> {
    try {
        const response = await fetch(`/api/account${path}`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({...body, ...targetFields(target)}),
        });
        const data = (await response.json().catch(() => ({}))) as {message?: string; redirect?: string};
        if (!response.ok) return {ok: false, message: data.message ?? "Não foi possível concluir agora. Tente de novo."};
        return {ok: true, redirect: data.redirect};
    } catch {
        return {ok: false, message: "Sem conexão. Confira a internet e tente de novo."};
    }
}

/** Depois de entrar: navegação completa (o destino pode ser o portal de uma empresa, em outro endereço). */
export function goAfterSignIn(redirect: string | undefined) {
    window.location.assign(redirect ?? "/vagas/minhas-candidaturas");
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PASSWORD_RULE = "De 8 a 72 caracteres, com letras e números.";

export function weakPassword(password: string): boolean {
    return password.length < 8 || !/\p{L}/u.test(password) || !/\d/.test(password);
}
