/**
 * Para onde a conta Gesint leva depois de entrar, criar a conta ou trocar a senha (`/account/*`).
 *
 * - `site`: uma página do Portal de Vagas (`voltar`). Qualquer outra coisa vira a lista de candidaturas. Com `popup`,
 *   a tela abriu num popup do próprio portal: depois do login ela vai a `/account/concluido`, que avisa a aba de origem.
 * - `company`: a página de carreiras de uma empresa, que abriu esta tela (normalmente num popup). Depois do login o
 *   servidor pede ao backend um código de uso único para a empresa e leva a janela ao portal dela. O endereço da
 *   empresa é montado no backend a partir do cadastro (nunca a partir do pedido): sem redirecionamento aberto.
 *
 * Os parâmetros viajam na URL das telas e no corpo das ações; são sempre conferidos aqui antes de usar.
 */

export type AccountTarget =
    | {kind: "site"; returnTo: string; popup?: boolean}
    | {kind: "company"; company: string; next: string; ref: string | null; popup: boolean};

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

export const DEFAULT_RETURN = "/vagas/minhas-candidaturas";
const COMPANY = /^[a-z0-9][a-z0-9_-]{0,62}$/;
/** Mesma regra do backend (`TalentHandoffService`): só páginas de carreiras da empresa. */
const COMPANY_NEXT = /^\/careers(\/[a-z0-9-]{1,160}){0,2}(\?token=[A-Za-z0-9._~-]{1,512})?$/;
const REF = /^[A-Za-z0-9_-]{16,64}$/;

/**
 * Para onde voltar no Portal de Vagas: só páginas dele. Outro domínio, `//`, `\` ou protocolo caem na lista de
 * candidaturas (evita redirecionamento aberto).
 */
export function safeReturnPath(raw: string | null | undefined): string {
    if (!raw || raw.length > 900) return DEFAULT_RETURN;
    if (/^\/vagas(\/[a-z0-9-]+)*(#candidatar)?$/.test(raw)) return raw;
    return DEFAULT_RETURN;
}

function read(params: Params, key: string): string | null {
    const value = params instanceof URLSearchParams ? params.get(key) : params[key];
    return typeof value === "string" ? value : null;
}

export function readTarget(params: Params): AccountTarget {
    const company = read(params, "company")?.trim().toLowerCase() ?? "";
    if (COMPANY.test(company)) {
        const next = read(params, "next") ?? "";
        const ref = read(params, "ref") ?? "";
        return {
            kind: "company",
            company,
            next: COMPANY_NEXT.test(next) ? next : "/careers/portal",
            ref: REF.test(ref) ? ref : null,
            popup: read(params, "popup") === "1",
        };
    }
    return {kind: "site", returnTo: safeReturnPath(read(params, "voltar")), popup: read(params, "popup") === "1"};
}

/** Campos do destino, para a URL das telas e o corpo das ações. */
export function targetFields(target: AccountTarget): Record<string, string> {
    if (target.kind === "site") return {voltar: target.returnTo, ...(target.popup ? {popup: "1"} : {})};
    return {
        company: target.company,
        next: target.next,
        ...(target.ref ? {ref: target.ref} : {}),
        ...(target.popup ? {popup: "1"} : {}),
    };
}

export const TARGET_KEYS = ["voltar", "company", "next", "ref", "popup"] as const;

export type AccountPage = "/account/login" | "/account/signup" | "/account/recovery" | "/account/concluido";

/** Link entre as telas da conta que leva junto o destino. */
export function accountHref(page: AccountPage, target: AccountTarget): string {
    return `${page}?${new URLSearchParams(targetFields(target)).toString()}`;
}

/** Para onde o Portal de Vagas vai depois de entrar: a página de volta, ou o aviso à aba de origem quando é popup. */
export function siteDestination(target: Extract<AccountTarget, {kind: "site"}>): string {
    return target.popup ? accountHref("/account/concluido", target) : target.returnTo;
}

/** Canal entre o popup da conta e a aba do Portal de Vagas que o abriu (mesma origem: só o site fala nele). */
export const SITE_ACCOUNT_CHANNEL = "gesint-site-account";
export type SiteAccountMessage = {type: "signed-in"} | {type: "ack"};
