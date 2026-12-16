import type {Metadata} from "next";

import {links} from "@/lib/links";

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
            <footer className="account-footer">
                <span>Gesint · Português (Brasil)</span>
                <nav aria-label="Links da conta" className="flex gap-6">
                    <a href={links.contact} target="_blank" rel="noopener">
                        Ajuda
                    </a>
                    <a href={links.privacy} target="_blank" rel="noopener">
                        Privacidade
                    </a>
                    <a href={links.terms} target="_blank" rel="noopener">
                        Termos
                    </a>
                </nav>
            </footer>
        </div>
    );
}
