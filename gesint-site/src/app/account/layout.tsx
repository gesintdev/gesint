import type {Metadata} from "next";

import {AccountFooter} from "@/components/account/AccountFooter";

export const metadata: Metadata = {
    title: "Conta Gesint",
    robots: {index: false},
};

/**
 * Conta Gesint: entrar, criar conta e recuperar, num lugar só, para o Portal de Vagas e para as páginas de
 * carreiras das empresas (que abrem estas telas num popup). Sem o cabeçalho do site: só o cartão e o rodapé curto.
 */
export default function AccountLayout({children}: LayoutProps<"/account">) {
    return (
        <div className="account-page">
            {children}
            <AccountFooter/>
        </div>
    );
}
