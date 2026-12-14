import type {Metadata} from "next";
import {Suspense} from "react";

import {DocumentList} from "@/components/collaborator-portal/DocumentList";
import {PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {PortalLoading} from "@/components/collaborator-portal/PortalLoading";
import {portalData} from "@/collaborator-portal/data";

export const metadata: Metadata = {title: "Documentos"};

/** Documentos: holerites de folha fechada e o contrato e os documentos da admissão. */
export default function CollaboratorDocumentsPage() {
    return (
        <>
            <PortalPageHead kicker="Documentos" title="Holerites e documentos" subtitle="Tudo o que é seu, guardado num lugar só, para baixar quando quiser."/>
            <div className="mt-7 md:mt-9">
                <Suspense fallback={<PortalLoading/>}>
                    <DocumentsContent/>
                </Suspense>
            </div>
        </>
    );
}

async function DocumentsContent() {
    return <DocumentList groups={await portalData.documentGroups()}/>;
}
