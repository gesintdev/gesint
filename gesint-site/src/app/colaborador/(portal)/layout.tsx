import type {Metadata} from "next";

import {PortalHeader} from "@/components/collaborator-portal/PortalHeader";
import {PortalTabBar} from "@/components/collaborator-portal/PortalTabBar";
import {portalData} from "@/collaborator-portal/data";

export const metadata: Metadata = {
    title: {default: "Portal do Colaborador — Gesint", template: "%s — Portal do Colaborador"},
    robots: {index: false},
};

/** Área do colaborador: topo com menu (desktop) e barra de navegação embaixo (celular). */
export default function CollaboratorPortalLayout({children}: LayoutProps<"/colaborador">) {
    const collaborator = portalData.collaborator();
    return (
        <div className="flex min-h-screen flex-1 flex-col">
            <PortalHeader
                person={{name: collaborator.socialName ?? collaborator.name, companyName: collaborator.companyName}}
                hasUnreadNotices={portalData.notices().length > 0}
            />
            <main className="cp-main">{children}</main>
            <PortalTabBar/>
        </div>
    );
}
