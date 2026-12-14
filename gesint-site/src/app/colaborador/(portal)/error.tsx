"use client";

import {AlertIcon} from "@/components/collaborator-portal/icons";
import {PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {Button} from "@/components/ui";

/** Backend fora do ar ou erro inesperado: a sessão continua e a pessoa tenta de novo. */
export default function CollaboratorPortalError({reset}: {error: Error & {digest?: string}; reset: () => void}) {
    return (
        <>
            <PortalPageHead kicker="Portal do Colaborador" title="Não deu para carregar agora"/>
            <div className="cp-callout cp-callout--warning mt-7 items-start md:mt-9">
                <AlertIcon className="mt-0.5"/>
                <p>O portal não conseguiu falar com o sistema da sua empresa. Seus registros estão guardados. Tente de novo em instantes.</p>
            </div>
            <Button className="mt-5" onClick={reset}>
                Tentar de novo
            </Button>
        </>
    );
}
