import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {accountHref, siteDestination} from "@/account/target";
import {AccountPageFallback} from "@/components/account/AccountPageFallback";
import {CompanyMissing} from "@/components/account/CompanyMissing";
import {SignUpFlow} from "@/components/account/SignUpFlow";
import {loadAccountPage} from "@/server/job-board/account-page";

export const metadata: Metadata = {
    title: "Criar conta — Conta Gesint",
    description: "Crie sua conta Gesint e acompanhe suas candidaturas em todas as empresas que usam o Gesint.",
};

export default function SignUpPage({searchParams}: PageProps<"/account/signup">) {
    return (
        <Suspense fallback={<AccountPageFallback/>}>
            <SignUp searchParams={searchParams}/>
        </Suspense>
    );
}

async function SignUp({searchParams}: {searchParams: PageProps<"/account/signup">["searchParams"]}) {
    const state = await loadAccountPage(await searchParams);
    if (state.companyMissing) return <CompanyMissing/>;
    // Quem já tem a conta aberta não cria outra: entra (Portal de Vagas) ou escolhe a conta (empresa).
    if (state.person) redirect(state.target.kind === "site" ? siteDestination(state.target) : accountHref("/account/login", state.target));
    return <SignUpFlow target={state.target} audience={{companyName: state.companyName}}/>;
}
