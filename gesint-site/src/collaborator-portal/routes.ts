import {links} from "@/lib/links";

/** Menu do portal. `short` é o rótulo da barra inferior do celular. */
export const portalNav = [
    {label: "Início", short: "Início", href: links.collaboratorPortal, icon: "home"},
    {label: "Meu ponto", short: "Ponto", href: `${links.collaboratorPortal}/ponto`, icon: "clock"},
    {label: "Minha jornada", short: "Jornada", href: `${links.collaboratorPortal}/jornada`, icon: "calendar"},
    {label: "Solicitações", short: "Pedidos", href: `${links.collaboratorPortal}/solicitacoes`, icon: "inbox"},
    {label: "Documentos", short: "Documentos", href: `${links.collaboratorPortal}/documentos`, icon: "file"},
] as const;

export const portalProfileHref = `${links.collaboratorPortal}/perfil`;
export const portalNewRequestHref = `${links.collaboratorPortal}/solicitacoes/nova`;

/** Portal de Vagas: área própria, sem o fundo animado do site. */
export function isJobBoardPath(pathname: string): boolean {
    return pathname === links.jobs || pathname.startsWith(`${links.jobs}/`);
}

/** Área logada do portal (sem as telas de entrada), onde o fundo animado e o "voltar ao topo" do site não aparecem. */
export function isPortalAppPath(pathname: string): boolean {
    if (pathname !== links.collaboratorPortal && !pathname.startsWith(`${links.collaboratorPortal}/`)) return false;
    return !pathname.startsWith(links.collaboratorLogin) && !pathname.startsWith(links.collaboratorFirstAccess);
}

/** Item ativo do menu: Início só na raiz; os demais também nas subpáginas. */
export function isNavActive(pathname: string, href: string): boolean {
    if (href === links.collaboratorPortal) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
}
