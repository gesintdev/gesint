import type {Metadata} from "next";
import Link from "next/link";
import {Suspense} from "react";

import {ChevronLeftIcon} from "@/components/collaborator-portal/icons";
import {NewRequestForm} from "@/components/collaborator-portal/NewRequestForm";
import {PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {portalNav} from "@/collaborator-portal/routes";

export const metadata: Metadata = {title: "Nova solicitação"};

/** Nova solicitação: coluna única e centralizada, para o pedido ser lido como um formulário só. */
export default function CollaboratorNewRequestPage() {
    return (
        <div className="mx-auto w-full max-w-3xl">
            <Link href={portalNav[3].href} className="cp-link mb-4 text-muted hover:text-ink">
                <ChevronLeftIcon className="size-4"/>
                Solicitações
            </Link>
            <PortalPageHead title="Nova solicitação" subtitle="O pedido vai direto para o RH da sua empresa."/>
            <div className="mt-7 md:mt-9">
                <Suspense fallback={null}>
                    <NewRequestForm/>
                </Suspense>
            </div>
        </div>
    );
}
