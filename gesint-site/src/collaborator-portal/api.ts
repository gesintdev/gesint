import {links} from "@/lib/links";

/** Resultado das ações do portal chamadas pela tela (`/api/colaborador/**`). */
export type PortalActionResult<T> = {ok: true; data: T} | {ok: false; message: string; status: number};

const UNAVAILABLE = "O portal está indisponível agora. Tente de novo em instantes.";

/**
 * Chama um Route Handler do portal. Sessão encerrada (401) em área logada leva de volta à entrada;
 * nas telas de entrada o 401 é "CPF ou PIN inválidos" e volta como mensagem.
 */
export async function portalAction<T = void>(path: string, init: {method?: string; body?: unknown} = {}, redirectOn401 = true): Promise<PortalActionResult<T>> {
    let response: Response;
    try {
        const form = init.body instanceof FormData;
        response = await fetch(`/api/colaborador${path}`, {
            method: init.method ?? "POST",
            headers: init.body === undefined || form ? undefined : {"Content-Type": "application/json"},
            body: init.body === undefined ? undefined : form ? (init.body as FormData) : JSON.stringify(init.body),
        });
    } catch {
        return {ok: false, message: "Sem conexão. Confira a internet e tente de novo.", status: 0};
    }
    if (response.status === 401 && redirectOn401) {
        window.location.assign(links.collaboratorLogin);
        return {ok: false, message: "Sua sessão terminou. Entre de novo.", status: 401};
    }
    const text = await response.text();
    const json = text ? (JSON.parse(text) as unknown) : undefined;
    if (!response.ok) {
        const message = (json as {message?: string} | undefined)?.message ?? UNAVAILABLE;
        return {ok: false, message, status: response.status};
    }
    return {ok: true, data: json as T};
}

/** Identificador do envio, para um clique repetido não virar dois pedidos. */
export function newRequestId(): string {
    return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
