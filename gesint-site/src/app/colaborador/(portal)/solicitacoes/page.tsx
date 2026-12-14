import type {Metadata} from "next";
import {Suspense} from "react";

import {PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {PortalLoading} from "@/components/collaborator-portal/PortalLoading";
import {RequestList} from "@/components/collaborator-portal/RequestList";
import {PlusIcon} from "@/components/collaborator-portal/icons";
import {ButtonLink} from "@/components/ui";
import {portalData} from "@/collaborator-portal/data";
import {portalNewRequestHref} from "@/collaborator-portal/routes";

export const metadata: Metadata = {title: "Solicitações"};

/** Solicitações: o que o colaborador pediu ao RH (últimos 90 dias) e em que pé está. */
export default function CollaboratorRequestsPage() {
    return (
        <>
            <PortalPageHead
                kicker="Solicitações"
                title="Seus pedidos ao RH"
                subtitle="Ajustes de ponto dos últimos 90 dias, com a resposta de cada um."
                action={
                    <ButtonLink href={portalNewRequestHref} className="gap-2 self-start md:self-auto">
                        <PlusIcon/>
                        Nova solicitação
                    </ButtonLink>
                }
            />
            <div className="mt-7 md:mt-9">
                <Suspense fallback={<PortalLoading/>}>
                    <RequestsContent/>
                </Suspense>
            </div>
        </>
    );
}

async function RequestsContent() {
    return <RequestList requests={await portalData.requests()}/>;
}
