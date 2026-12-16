import type {Metadata} from "next";
import {Suspense} from "react";

import {readTarget} from "@/account/target";
import {AccountPageFallback} from "@/components/account/AccountPageFallback";
import {SitePopupDone} from "@/components/account/SitePopupDone";

export const metadata: Metadata = {
    title: "Pronto — Conta Gesint",
};

/** Fim do login no popup do Portal de Vagas: avisa a aba que abriu e fecha (ou segue nesta janela). */
export default function DonePage({searchParams}: PageProps<"/account/concluido">) {
    return (
        <Suspense fallback={<AccountPageFallback/>}>
            <Done searchParams={searchParams}/>
        </Suspense>
    );
}

async function Done({searchParams}: {searchParams: PageProps<"/account/concluido">["searchParams"]}) {
    const target = readTarget(await searchParams);
    return <SitePopupDone returnTo={target.kind === "site" ? target.returnTo : "/vagas"}/>;
}
