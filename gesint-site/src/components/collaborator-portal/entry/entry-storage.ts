/** Código da empresa lembrado neste aparelho, para o colaborador não digitar toda vez. */
const COMPANY_CODE_KEY = "gesint.collaborator.companyCode";

export function readRememberedCompanyCode(): string {
    try {
        return window.localStorage.getItem(COMPANY_CODE_KEY) ?? "";
    } catch {
        return "";
    }
}

export function rememberCompanyCode(code: string | null) {
    try {
        if (code) window.localStorage.setItem(COMPANY_CODE_KEY, code);
        else window.localStorage.removeItem(COMPANY_CODE_KEY);
    } catch {
        // armazenamento indisponível (aba anônima restrita): segue sem lembrar
    }
}
