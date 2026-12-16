/**
 * Login do candidato pela conta Gesint, que fica no site (`www.gesint.com.br/account/*`), o mesmo do Portal de
 * Vagas. A página da empresa abre a tela num popup; depois do login o site leva o popup a
 * `/careers/portal/retorno#code=...` (desta empresa), e a página de retorno entrega o código à aba que abriu o
 * popup por um BroadcastChannel (mesma origem). A aba troca o código pela sessão no backend.
 *
 * - `ref`: marca aleatória da aba que pediu o login. Só ela aceita o código: um link de retorno forjado por outra
 *   pessoa não entra com a conta dela nesta aba.
 * - Sem popup (bloqueado, celular): a própria aba vai ao site e volta; a marca fica no sessionStorage da aba.
 */

export type GesintAccountPage = "login" | "signup";

export const ACCOUNT_CHANNEL = "gesint-candidate-account";
const REF_KEY = "gesint-candidate.account-ref";

export type AccountChannelMessage = { type: "handoff"; ref: string; code: string } | { type: "ack"; ref: string };

export function newAccountRef(): string {
    const bytes = new Uint8Array(24);
    window.crypto.getRandomValues(bytes);
    return btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
}

export function rememberAccountRef(ref: string): void {
    window.sessionStorage.setItem(REF_KEY, ref);
}

/** Marca do login pendente desta aba (vale também depois de recarregar a página com o popup aberto). */
export function pendingAccountRef(): string | null {
    return window.sessionStorage.getItem(REF_KEY);
}

/** Confere e gasta a marca guardada nesta aba (volta sem popup). */
export function takeAccountRef(ref: string | null): boolean {
    const saved = window.sessionStorage.getItem(REF_KEY);
    if (!ref || !saved || saved !== ref) {
        return false;
    }
    window.sessionStorage.removeItem(REF_KEY);
    return true;
}

export function accountPageUrl(
    accountUrl: string,
    page: GesintAccountPage,
    params: { company: string; next: string; ref: string; popup: boolean },
): string {
    const query = new URLSearchParams({ company: params.company, next: params.next, ref: params.ref });
    if (params.popup) {
        query.set("popup", "1");
    }
    return `${accountUrl.replace(/\/+$/, "")}/${page}?${query.toString()}`;
}

/** Popup só com mouse e tela larga; no celular o "popup" vira outra aba e a ida e volta na mesma aba é melhor. */
export function prefersPopup(): boolean {
    return window.matchMedia("(pointer: fine)").matches && window.innerWidth >= 720;
}

/** Último popup aberto por esta aba: fechado antes de abrir outro, para a conta sempre começar do zero. */
let lastPopup: Window | null = null;

/**
 * Janela centralizada sobre a página, no tamanho da tela da conta em uma coluna. Cada abertura usa um nome novo
 * (prefixo `gesint-account`, que a tela da conta usa para saber que está num popup) e fecha a anterior: o navegador
 * nunca reaproveita uma janela antiga com o formulário preenchido.
 */
export function openAccountPopup(url: string): Window | null {
    if (lastPopup && !lastPopup.closed) {
        lastPopup.close();
    }
    const width = 520;
    const height = 720;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    lastPopup = window.open(url, `gesint-account-${Date.now()}`, `popup=yes,width=${width},height=${height},left=${left},top=${top}`);
    return lastPopup;
}

/** Lê o fragmento do retorno (`#code=...&next=...&ref=...&popup=1`). */
export function readHandoffFragment(hash: string) {
    const params = new URLSearchParams(hash.replace(/^#/, ""));
    return {
        code: params.get("code"),
        next: params.get("next"),
        ref: params.get("ref"),
        popup: params.get("popup") === "1",
    };
}
