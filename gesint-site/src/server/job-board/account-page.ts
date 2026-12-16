import "server-only";

import {type AccountTarget, readTarget} from "@/account/target";
import {fetchCompanyName, fetchMe, readTalentSession} from "@/server/job-board/account";

type SearchParams = Record<string, string | string[] | undefined>;

export type AccountPageState = {
    target: AccountTarget;
    /** Empresa que abriu o login (`null` no Portal de Vagas). */
    companyName: string | null;
    /** A empresa pedida não existe ou não aceita login agora. */
    companyMissing: boolean;
    /** Conta já aberta no site (cookie conferido no backend). */
    person: {fullName: string; email: string} | null;
    error: string | null;
};

const ERRORS: Record<string, string> = {
    cancelado: "O login com Google foi cancelado.",
    expirado: "O login demorou demais ou foi aberto em outra aba. Tente de novo.",
    google: "Não foi possível confirmar o login com o Google. Tente de novo.",
    indisponivel: "O login com Google está indisponível no momento. Use o e-mail ou tente de novo em instantes.",
    empresa: "Sua conta abriu, mas a página da empresa não respondeu. Tente continuar de novo.",
};

/** O que as telas da conta precisam: destino conferido, nome da empresa, conta aberta e o erro da volta do Google. */
export async function loadAccountPage(params: SearchParams): Promise<AccountPageState> {
    const target = readTarget(params);
    const [companyName, person] = await Promise.all([
        target.kind === "company" ? fetchCompanyName(target.company).catch(() => null) : Promise.resolve(null),
        currentPerson(),
    ]);
    const erro = typeof params.erro === "string" ? params.erro : "";
    return {
        target,
        companyName,
        companyMissing: target.kind === "company" && !companyName,
        person,
        error: ERRORS[erro] ?? null,
    };
}

async function currentPerson() {
    // Cookie de sessão encerrada ou vencida não conta: confere no backend.
    const session = await readTalentSession();
    return session ? await fetchMe(session).catch(() => null) : null;
}
