import {accountHref, type AccountPage} from "@/account/target";

/**
 * Popup da conta Gesint no Portal de Vagas. Só com mouse e tela larga: no celular a janela nova vira outra aba
 * e atrapalha mais do que ajuda, então lá a tela da conta abre na própria aba.
 */
export function prefersPopup(): boolean {
    return window.matchMedia("(pointer: fine)").matches && window.innerWidth >= 720;
}

/** Janela centralizada sobre a página, no tamanho da tela da conta em uma coluna (o mesmo das empresas). */
export function openAccountPopup(page: AccountPage, returnTo: string): Window | null {
    const width = 520;
    const height = 720;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    const url = accountHref(page, {kind: "site", returnTo, popup: true});
    return window.open(url, "gesint-account", `popup=yes,width=${width},height=${height},left=${left},top=${top}`);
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
