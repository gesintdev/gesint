import type {Metadata} from "next";
import {Suspense} from "react";

import {AccountPageFallback} from "@/components/account/AccountPageFallback";
import {CompanyMissing} from "@/components/account/CompanyMissing";
import {RecoveryFlow} from "@/components/account/RecoveryFlow";
import {loadAccountPage} from "@/server/job-board/account-page";

export const metadata: Metadata = {
    title: "Recuperar a conta — Conta Gesint",
    description: "Crie uma nova senha para a sua conta Gesint com um código enviado ao e-mail.",
};

export default function RecoveryPage({searchParams}: PageProps<"/account/recovery">) {
    return (
        <Suspense fallback={<AccountPageFallback/>}>
            <Recovery searchParams={searchParams}/>
        </Suspense>
    );
}

async function Recovery({searchParams}: {searchParams: PageProps<"/account/recovery">["searchParams"]}) {
    const state = await loadAccountPage(await searchParams);
    if (state.companyMissing) return <CompanyMissing/>;
    return <RecoveryFlow target={state.target} audience={{companyName: state.companyName}}/>;
}
