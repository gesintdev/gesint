import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {AccountPageFallback} from "@/components/account/AccountPageFallback";
import {CompanyMissing} from "@/components/account/CompanyMissing";
import {LoginFlow} from "@/components/account/LoginFlow";
import {siteDestination} from "@/account/target";
import {loadAccountPage} from "@/server/job-board/account-page";

export const metadata: Metadata = {
    title: "Fazer login — Conta Gesint",
    description: "Entre na sua conta Gesint para se candidatar e acompanhar suas candidaturas.",
};

export default function LoginPage({searchParams}: PageProps<"/account/login">) {
    return (
        <Suspense fallback={<AccountPageFallback/>}>
            <Login searchParams={searchParams}/>
        </Suspense>
    );
}

async function Login({searchParams}: {searchParams: PageProps<"/account/login">["searchParams"]}) {
    const state = await loadAccountPage(await searchParams);
    if (state.companyMissing) return <CompanyMissing/>;
    // No Portal de Vagas, quem já entrou segue direto; para uma empresa, escolhe a conta (o clique autoriza).
    if (state.person && state.target.kind === "site") redirect(siteDestination(state.target));
    return (
        <LoginFlow
            target={state.target}
            audience={{companyName: state.companyName}}
            person={state.person}
            initialError={state.error}
        />
    );
}
