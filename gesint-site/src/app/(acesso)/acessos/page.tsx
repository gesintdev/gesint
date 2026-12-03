import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {Enter} from "@/components/motion";
import {HubAccess} from "@/components/pages/HubAccess";
import {PageHeading} from "@/components/pages/PageHeading";
import {links} from "@/lib/links";
import {findHubUserById, listHubClients, type HubClient} from "@/server/hub";
import {readSessionUserId} from "@/server/session";

export const metadata: Metadata = {title: "Seus acessos — Gesint", robots: {index: false}};

export default function HubPage() {
    return (
        <Suspense fallback={null}>
            <HubContent/>
        </Suspense>
    );
}

async function HubContent() {
    const userId = await readSessionUserId();
    if (!userId) redirect(links.login);

    let name = "";
    let email = "";
    let clients: HubClient[] = [];
    let unavailable = false;
    try {
        const user = await findHubUserById(userId);
        if (!user) redirect(links.login);
        name = user.name;
        email = user.email;
        clients = await listHubClients(user.email);
    } catch (error) {
        if (isRedirect(error)) throw error;
        console.error("[hub] acessos", error);
        unavailable = true;
    }

    const firstName = name.split(" ")[0] || "olá";

    return (
        <>
            <PageHeading
                eyebrow="SEUS ACESSOS"
                lines={["Escolha a", "empresa."]}
                description={
                    unavailable
                        ? "Não conseguimos consultar as empresas agora."
                        : `Olá, ${firstName}. O sistema abre em uma nova aba, com o e-mail já preenchido. A senha é a da empresa.`
                }
            />
            <Enter delay={0.35} className="mt-8 md:mt-10">
                <HubAccess email={email} clients={clients} unavailable={unavailable}/>
            </Enter>
        </>
    );
}

function isRedirect(error: unknown): boolean {
    return Boolean(error && typeof error === "object" && "digest" in error && String((error as {digest?: string}).digest).startsWith("NEXT_REDIRECT"));
}
