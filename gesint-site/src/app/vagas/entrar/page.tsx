import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {SignInChoices} from "@/components/job-board/SignInChoices";
import {PageHeading} from "@/components/pages/PageHeading";
import {SmartLink} from "@/components/SmartLink";
import {FormNotice} from "@/components/forms";
import {Container} from "@/components/ui";
import {fetchMe, readTalentSession} from "@/server/job-board/account";
import {safeReturnPath} from "@/server/job-board/google";

export const metadata: Metadata = {
    title: "Entrar — Vagas Gesint",
    description: "Entre na sua conta Gesint para se candidatar e acompanhar suas candidaturas.",
    robots: {index: false},
};

const ERRORS: Record<string, string> = {
    cancelado: "O login com Google foi cancelado.",
    expirado: "O login demorou demais ou foi aberto em outra aba. Tente de novo.",
    google: "Não foi possível confirmar o login com o Google. Tente de novo.",
    indisponivel: "O login está indisponível no momento. Tente de novo em instantes.",
};

export default function SignInPage({searchParams}: PageProps<"/vagas/entrar">) {
    return (
        <Container>
            <Suspense fallback={<div className="jb-auth jb-skeleton h-[420px]"/>}>
                <SignIn searchParams={searchParams}/>
            </Suspense>
        </Container>
    );
}

async function SignIn({searchParams}: {searchParams: PageProps<"/vagas/entrar">["searchParams"]}) {
    const params = await searchParams;
    const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : null);
    const error = ERRORS[text(params.erro) ?? ""];
    // Cookie de sessão encerrada ou vencida não conta: confere no backend.
    const session = await readTalentSession();
    const me = session ? await fetchMe(session).catch(() => null) : null;

    const returnTo = safeReturnPath(text(params.voltar));
    if (me) redirect(returnTo);
    return (
        <div className="jb-auth">
            <div>
                <PageHeading
                    eyebrow="PORTAL DE VAGAS"
                    lines={["Entre na sua", "conta Gesint."]}
                    description="Com a conta você se candidata e vê, em um só lugar, as vagas em que se candidatou e em que etapa cada processo está — em todas as empresas que usam o Gesint."
                />
            </div>
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            <SignInChoices returnTo={returnTo}/>
            <PrivacyNote/>
            <SmartLink href="/vagas" className="text-small text-muted hover:text-ink">
                ← Voltar para as vagas
            </SmartLink>
        </div>
    );
}

function PrivacyNote() {
    return (
        <div className="grid gap-2 border-t border-line pt-5 text-small text-muted">
            <p>
                <strong className="font-medium text-ink">O que guardamos:</strong> seu nome, seu e-mail e, se entrar pelo
                Google, o identificador da conta Google (sem acesso à senha nem a outros dados do Google). A senha da conta
                Gesint fica só cifrada.
            </p>
            <p>
                Aparecem na sua conta as candidaturas feitas com o mesmo e-mail. Os dados de cada
                candidatura continuam com a empresa da vaga. Veja a{" "}
                <SmartLink href="/privacidade" className="text-brand hover:text-brand-hover">
                    política de privacidade
                </SmartLink>
                .
            </p>
        </div>
    );
}
