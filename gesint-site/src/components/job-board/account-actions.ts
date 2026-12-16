/** Chamada às ações da conta do candidato (Route Handlers do próprio site). Nunca lança: devolve a mensagem. */
export type AccountResult = {ok: true; redirect?: string} | {ok: false; message: string};

export async function accountAction(path: string, body: Record<string, string>): Promise<AccountResult> {
    try {
        const response = await fetch(`/api/vagas/conta${path}`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(body),
        });
        const data = (await response.json().catch(() => ({}))) as {message?: string; redirect?: string};
        if (!response.ok) return {ok: false, message: data.message ?? "Não foi possível concluir agora. Tente de novo."};
        return {ok: true, redirect: data.redirect};
    } catch {
        return {ok: false, message: "Sem conexão. Confira a internet e tente de novo."};
    }
}

/** Links da conta que levam junto o destino depois do login. */
export function accountHref(path: "/vagas/entrar" | "/vagas/cadastrar" | "/vagas/senha", returnTo: string): string {
    return `${path}?${new URLSearchParams({voltar: returnTo}).toString()}`;
}

/** Depois de entrar: navegação completa (o destino pode ser o portal de uma empresa, em outro endereço). */
export function goAfterSignIn(redirect: string | undefined, fallback: string) {
    window.location.assign(redirect ?? fallback);
}
