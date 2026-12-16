import type {Metadata} from "next";
import {Suspense} from "react";

import {PortalHeader} from "@/components/collaborator-portal/PortalHeader";
import {PortalTabBar} from "@/components/collaborator-portal/PortalTabBar";
import {portalData} from "@/collaborator-portal/data";

export const metadata: Metadata = {
    title: {default: "Portal do Colaborador — Gesint", template: "%s — Portal do Colaborador"},
    robots: {index: false},
};

/** Área do colaborador: topo com menu (desktop) e barra de navegação embaixo (celular). */
export default function CollaboratorPortalLayout({children}: LayoutProps<"/colaborador">) {
    return (
        <div className="flex min-h-screen flex-1 flex-col">
            <Suspense fallback={<PortalHeader/>}>
                <Header/>
            </Suspense>
            <main className="cp-main">{children}</main>
            <PortalTabBar/>
        </div>
    );
}

async function Header() {
    const person = await portalData.collaborator().then(
        (collaborator) => ({name: collaborator.socialName ?? collaborator.name, companyName: collaborator.companyName}),
        (error: unknown) => {
            // Redirecionamento para a entrada segue; backend fora mostra o topo sem a conta (a página exibe o erro).
            if (isNextControlFlow(error)) throw error;
            return undefined;
        },
    );
    return <PortalHeader person={person}/>;
}

function isNextControlFlow(error: unknown): boolean {
    const digest = error && typeof error === "object" && "digest" in error ? String((error as {digest?: unknown}).digest) : "";
    return digest.startsWith("NEXT_");
}
