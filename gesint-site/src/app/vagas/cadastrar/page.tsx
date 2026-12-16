import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {GoogleSignInButton} from "@/components/job-board/GoogleSignInButton";
import {OrDivider} from "@/components/job-board/SignInChoices";
import {SignUpForm} from "@/components/job-board/SignUpForm";
import {PageHeading} from "@/components/pages/PageHeading";
import {SmartLink} from "@/components/SmartLink";
import {Container} from "@/components/ui";
import {fetchMe, readTalentSession} from "@/server/job-board/account";
import {safeReturnPath} from "@/server/job-board/google";

export const metadata: Metadata = {
    title: "Criar conta — Vagas Gesint",
    description: "Crie sua conta Gesint para se candidatar e acompanhar suas candidaturas.",
    robots: {index: false},
};

export default function SignUpPage({searchParams}: PageProps<"/vagas/cadastrar">) {
    return (
        <Container>
            <Suspense fallback={<div className="jb-auth jb-skeleton h-[520px]"/>}>
                <SignUp searchParams={searchParams}/>
            </Suspense>
        </Container>
    );
}

async function SignUp({searchParams}: {searchParams: PageProps<"/vagas/cadastrar">["searchParams"]}) {
    const params = await searchParams;
    const returnTo = safeReturnPath(typeof params.voltar === "string" ? params.voltar : null);
    const session = await readTalentSession();
    if (session && (await fetchMe(session).catch(() => null))) redirect(returnTo);
    return (
        <div className="jb-auth">
            <div>
                <PageHeading
                    eyebrow="PORTAL DE VAGAS"
                    lines={["Criar conta", "Gesint."]}
                    description="Uma conta só para se candidatar e acompanhar suas candidaturas em todas as empresas que usam o Gesint. Vamos confirmar seu e-mail com um código."
                />
            </div>
            <GoogleSignInButton returnTo={returnTo} label="Criar conta com Google" className="w-full"/>
            <OrDivider/>
            <SignUpForm returnTo={returnTo}/>
            <p className="border-t border-line pt-5 text-small text-muted">
                Guardamos seu nome, seu e-mail e a senha cifrada. Os dados de cada candidatura ficam com a empresa da vaga.
                Veja a{" "}
                <SmartLink href="/privacidade" className="text-brand hover:text-brand-hover">
                    política de privacidade
                </SmartLink>
                .
            </p>
        </div>
    );
}
