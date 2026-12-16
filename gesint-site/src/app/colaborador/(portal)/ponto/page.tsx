import type {Metadata} from "next";
import {Suspense} from "react";

import {ClockCard} from "@/components/collaborator-portal/ClockCard";
import {PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {PortalLoading} from "@/components/collaborator-portal/PortalLoading";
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
            <Suspense fallback={<PortalLoading/>}>
                <PointContent/>
            </Suspense>
        </>
    );
}

async function PointContent() {
    const [clock, timesheet] = await Promise.all([portalData.clock(), portalData.timesheet()]);
    return (
        <>
            <div className="mt-7 md:mt-9">
                <ClockCard context={clock}/>
            </div>
            <h2 className="cp-section-title mt-10">{portalData.currentMonthLabel()}</h2>
            <div className="mt-4">
                <Timesheet days={timesheet}/>
            </div>
        </>
    );
}
