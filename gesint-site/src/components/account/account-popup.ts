import {accountHref, type AccountPage} from "@/account/target";

/** Prefixo do nome das janelas da conta: dentro delas, `window.name` diz que a tela está num popup. */
const POPUP_NAME = "gesint-account";

/** Último popup aberto por esta aba: fechado antes de abrir outro, para a conta sempre começar do zero. */
let lastPopup: Window | null = null;

/**
 * Popup da conta Gesint no Portal de Vagas. Só com mouse e tela larga: no celular a janela nova vira outra aba
 * e atrapalha mais do que ajuda, então lá a tela da conta abre na própria aba.
 */
export function prefersPopup(): boolean {
    return window.matchMedia("(pointer: fine)").matches && window.innerWidth >= 720;
}

function centeredFeatures(width: number, height: number): string {
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    return `popup=yes,width=${width},height=${height},left=${left},top=${top}`;
}

/**
 * Janela centralizada sobre a página, no tamanho da tela da conta em uma coluna (o mesmo das empresas). Cada abertura
 * usa um nome novo e fecha a anterior: o navegador nunca reaproveita uma janela antiga com o formulário preenchido.
 */
export function openAccountPopup(page: AccountPage, returnTo: string): Window | null {
    if (lastPopup && !lastPopup.closed) lastPopup.close();
    const url = accountHref(page, {kind: "site", returnTo, popup: true});
    lastPopup = window.open(url, `${POPUP_NAME}-${Date.now()}`, centeredFeatures(520, 720));
    return lastPopup;
}

/** Esta página está num popup da conta (aberto pelo portal ou pela página de carreiras de uma empresa)? */
export function inAccountPopup(): boolean {
    return window.name.startsWith(POPUP_NAME);
}

/**
 * Página de apoio (ajuda, privacidade, termos) a partir do popup: numa aba nova, como fora dele, e o popup volta para a
 * frente em seguida (o navegador muda para a aba nova e deixaria o login escondido atrás da página).
 */
export function openInNewTabKeepingPopup(url: string) {
    window.open(url, "_blank", "noopener");
    window.setTimeout(() => window.focus(), 0);
}

/**
 * Leva a aba ao destino com a sessão nova. Na mesma página (ex.: `/vagas/x#candidatar` a partir da própria vaga) só
 * trocar o `#` não recarrega: aí recarrega de propósito, para o servidor ler o cookie e mostrar o formulário.
 */
export function goSignedIn(returnTo: string) {
    const url = new URL(returnTo, window.location.href);
    if (url.pathname === window.location.pathname) {
        window.history.replaceState(null, "", url);
        window.location.reload();
        return;
    }
    window.location.assign(url);
}
