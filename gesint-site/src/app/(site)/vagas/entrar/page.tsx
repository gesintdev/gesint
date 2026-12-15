import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {GoogleSignInButton} from "@/components/job-board/GoogleSignInButton";
import {SmartLink} from "@/components/SmartLink";
import {FormNotice} from "@/components/forms";
import {Container} from "@/components/ui";
import {fetchMe, readTalentSession} from "@/server/job-board/account";
import {safeReturnPath} from "@/server/job-board/google";

export const metadata: Metadata = {
    title: "Entrar — Vagas Gesint",
    description: "Entre com sua conta Google para acompanhar suas candidaturas.",
    robots: {index: false},
};

const ERRORS: Record<string, string> = {
    cancelado: "O login com Google foi cancelado.",
    expirado: "O login demorou demais ou foi aberto em outra aba. Tente de novo.",
    google: "Não foi possível confirmar o login com o Google. Tente de novo.",
    indisponivel: "O login está indisponível no momento. Você ainda pode se candidatar sem conta.",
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
    const returnTo = safeReturnPath(typeof params.voltar === "string" ? params.voltar : null);
    // Cookie de sessão encerrada ou vencida não conta: confere no backend antes de pular o login.
    const session = await readTalentSession();
    if (session && (await fetchMe(session).catch(() => null))) redirect(returnTo);
    const error = typeof params.erro === "string" ? ERRORS[params.erro] : undefined;
    return (
        <div className="jb-auth">
            <div>
                <h1 className="text-title font-light tracking-section text-ink">Acompanhe suas candidaturas</h1>
                <p className="mt-2 text-body text-muted">
                    Entre com o Google para ver, em um só lugar, as vagas em que você se candidatou e em que etapa cada
                    processo está — em todas as empresas que usam o Gesint.
                </p>
            </div>
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            <GoogleSignInButton returnTo={returnTo} className="w-full"/>
            <div className="grid gap-2 border-t border-line pt-5 text-small text-muted">
                <p>
                    <strong className="font-medium text-ink">O que guardamos:</strong> seu nome, seu e-mail e o
                    identificador da sua conta Google. Não temos acesso à sua senha nem a outros dados do Google.
                </p>
                <p>
                    Aparecem aqui as candidaturas feitas com o mesmo e-mail da conta Google. Os dados de cada candidatura
                    continuam com a empresa da vaga. Veja a{" "}
                    <SmartLink href="/privacidade" className="text-brand hover:text-brand-hover">
                        política de privacidade
                    </SmartLink>
                    .
                </p>
            </div>
            <SmartLink href="/vagas" className="text-small text-muted hover:text-ink">
                ← Voltar para as vagas
            </SmartLink>
        </div>
    );
}
