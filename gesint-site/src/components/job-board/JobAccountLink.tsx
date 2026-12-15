import {SmartLink} from "@/components/SmartLink";
import {readTalentSession} from "@/server/job-board/account";

/** Topo do Portal de Vagas: "Entrar" ou "Minhas candidaturas". Só olha o cookie (sem chamar o backend). */
export async function JobAccountLink() {
    const session = await readTalentSession();
    return session ? (
        <SmartLink href="/vagas/minhas-candidaturas" className="jb-account-link">
            Minhas candidaturas
        </SmartLink>
    ) : (
        <SmartLink href="/vagas/entrar" className="jb-account-link">
            Entrar para acompanhar candidaturas
        </SmartLink>
    );
}
