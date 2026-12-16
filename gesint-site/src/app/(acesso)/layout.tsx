import {Suspense} from "react";

import {AccessShell} from "@/components/AccessShell";
import {AccountCard} from "@/components/AccountCard";
import {links} from "@/lib/links";
import {loadHeaderAccount} from "@/server/account";

async function AccessAccount() {
    const account = await loadHeaderAccount();
    if (!account) return null;
    return <AccountCard account={account} redirectTo={links.login}/>;
}

const STAGE = {
    eyebrow: "Área do cliente",
    lines: ["Sua gestão de pessoas,", "num lugar só."],
    points: ["DP, RH e ponto no mesmo cadastro", "Todas as empresas da sua conta", "Assistente de I.A. em cada tela"],
};

/** Páginas de acesso da Área do cliente: o painel da área à esquerda (desktop) e o formulário. */
export default function AccessLayout({children}: LayoutProps<"/">) {
    return (
        <AccessShell
            stage={STAGE}
            aside={
                <Suspense fallback={null}>
                    <AccessAccount/>
                </Suspense>
            }
        >
            {children}
        </AccessShell>
    );
}
