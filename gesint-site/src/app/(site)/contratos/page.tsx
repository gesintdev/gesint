import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {PageHeading} from "@/components/pages/PageHeading";
import {ContractsView} from "@/components/pages/ContractsView";
import {Container} from "@/components/ui";
import {links} from "@/lib/links";
import {listBuyerContracts, type HubContractGroup} from "@/server/contracts";
import {findHubUserById} from "@/server/hub";
import {readSessionUserId} from "@/server/session";

export const metadata: Metadata = {title: "Seus contratos — Gesint", robots: {index: false}};

export default function ContractsPage() {
    return (
        <Suspense fallback={null}>
            <ContractsContent/>
        </Suspense>
    );
}

async function ContractsContent() {
    const userId = await readSessionUserId();
    if (!userId) redirect(links.login);

    let firstName = "olá";
    let groups: HubContractGroup[] = [];
    let unavailable = false;
    try {
        const user = await findHubUserById(userId);
        if (!user) redirect(links.login);
        firstName = user.name.split(" ")[0] || "olá";
        groups = await listBuyerContracts(user.email);
    } catch (error) {
        if (isRedirect(error)) throw error;
        console.error("[hub] contratos", error);
        unavailable = true;
    }

    return (
        <Container>
            <div className="max-w-[820px] pt-10 pb-16 md:pt-[50px] md:pb-[90px]">
                <PageHeading
                    eyebrow="SEUS CONTRATOS"
                    lines={["O que está", "contratado."]}
                    description={
                        unavailable
                            ? "Não conseguimos consultar os contratos agora."
                            : `Olá, ${firstName}. Aqui ficam o plano e os sistemas contratados das empresas em que este e-mail está no Admin.`
                    }
                />
                <ContractsView groups={groups} unavailable={unavailable}/>
            </div>
        </Container>
    );
}

function isRedirect(error: unknown): boolean {
    return Boolean(error && typeof error === "object" && "digest" in error && String((error as {digest?: string}).digest).startsWith("NEXT_REDIRECT"));
}
