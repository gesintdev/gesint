import Link from "next/link";

import {AccountPanel} from "@/components/account/AccountPanel";
import {links} from "@/lib/links";

/** Login pedido para uma empresa que não existe, está bloqueada ou não aceita candidatos agora. */
export function CompanyMissing() {
    return (
        <AccountPanel
            stepKey="missing"
            title="Não encontramos esta empresa"
            lead="O link da página de carreiras pode estar errado ou a empresa não está recebendo candidaturas agora. Volte à página da vaga e tente de novo."
        >
            <p className="text-body text-muted">
                Você também pode procurar vagas de todas as empresas no{" "}
                <Link href={links.jobs} className="font-medium text-brand hover:text-brand-hover">
                    Portal de Vagas
                </Link>
                .
            </p>
        </AccountPanel>
    );
}
