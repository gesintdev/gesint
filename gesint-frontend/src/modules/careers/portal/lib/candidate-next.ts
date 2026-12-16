/**
 * Para onde o portal do candidato volta depois do login: so paginas de carreiras desta empresa. Qualquer outra
 * coisa (outro dominio, `//`, area interna do ERP) volta para o portal. Mesma regra do backend e do site.
 */
const NEXT = /^\/careers(\/[a-z0-9-]{1,160}){0,2}(\?token=[A-Za-z0-9._~-]{1,512})?$/;

export const CANDIDATE_PORTAL_HOME = "/careers/portal";

export function safeCandidateNext(raw: string | null | undefined): string {
    const value = raw?.trim() ?? "";
    return NEXT.test(value) ? value : CANDIDATE_PORTAL_HOME;
}
