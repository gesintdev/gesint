import type {Metadata} from "next";

import {DocumentList} from "@/components/collaborator-portal/DocumentList";
import {PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {portalData} from "@/collaborator-portal/data";

export const metadata: Metadata = {title: "Documentos"};

/** Documentos: holerites, informes, contrato e o que o RH enviou, sem precisar pedir. */
export default function CollaboratorDocumentsPage() {
    return (
        <>
            <PortalPageHead kicker="Documentos" title="Holerites e documentos" subtitle="Tudo o que é seu, guardado num lugar só, para baixar quando quiser."/>
            <div className="mt-7 md:mt-9">
                <DocumentList groups={portalData.documentGroups()}/>
            </div>
        </>
    );
}
