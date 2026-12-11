import type {Metadata} from "next";

import {ClockCard} from "@/components/collaborator-portal/ClockCard";
import {PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {Timesheet} from "@/components/collaborator-portal/Timesheet";
import {ButtonLink} from "@/components/ui";
import {portalData} from "@/collaborator-portal/data";
import {portalNewRequestHref} from "@/collaborator-portal/routes";

export const metadata: Metadata = {title: "Meu ponto"};

/** Meu ponto: registrar o ponto de hoje e conferir cada marcação do mês. */
export default function CollaboratorPointPage() {
    return (
        <>
            <PortalPageHead
                kicker="Meu ponto"
                title="Registro e espelho de ponto"
                subtitle="Cada marcação que você fez, como o RH vê."
                action={
                    <ButtonLink href={`${portalNewRequestHref}?tipo=ajuste`} variant="outline" className="self-start md:self-auto">
                        Pedir ajuste de ponto
                    </ButtonLink>
                }
            />
            <div className="mt-7 md:mt-9">
                <ClockCard schedule={portalData.todaySchedule()} initialPunches={portalData.todayPunches()}/>
            </div>
            <h2 className="cp-section-title mt-10">Dezembro de 2026</h2>
            <div className="mt-4">
                <Timesheet days={portalData.timesheet()}/>
            </div>
        </>
    );
}
