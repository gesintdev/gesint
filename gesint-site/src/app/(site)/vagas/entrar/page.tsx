import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {SignInChoices} from "@/components/job-board/SignInChoices";
import {SmartLink} from "@/components/SmartLink";
import {FormNotice} from "@/components/forms";
import {Container} from "@/components/ui";
import type {TalentMe} from "@/job-board/types";
import {fetchHandoffTarget, fetchMe, readTalentSession} from "@/server/job-board/account";
import {companySignInPath, safeCompany, safeCompanyDestination, safeReturnPath} from "@/server/job-board/google";

export const metadata: Metadata = {
    title: "Entrar — Vagas Gesint",
    description: "Entre na sua conta Gesint para se candidatar e acompanhar suas candidaturas.",
    robots: {index: false},
};

const ERRORS: Record<string, string> = {
    cancelado: "O login com Google foi cancelado.",
    expirado: "O login demorou demais ou foi aberto em outra aba. Tente de novo.",
    google: "Não foi possível confirmar o login com o Google. Tente de novo.",
    indisponivel: "O login está indisponível no momento. Você ainda pode se candidatar sem conta.",
    empresa: "Não foi possível abrir o portal da empresa agora. Tente de novo.",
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

    const company = safeCompany(text(params.empresa));
    if (company) {
        return <CompanySignIn company={company} destination={safeCompanyDestination(text(params.destino))} me={me} error={error}/>;
    }

    const returnTo = safeReturnPath(text(params.voltar));
    if (me) redirect(returnTo);
    return (
        <div className="jb-auth">
            <div>
                <h1 className="text-title font-light tracking-section text-ink">Entre na sua conta Gesint</h1>
                <p className="mt-2 text-body text-muted">
                    Com a conta você se candidata e vê, em um só lugar, as vagas em que se candidatou e em que etapa cada
                    processo está — em todas as empresas que usam o Gesint.
                </p>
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

/**
 * Login no portal de uma empresa com a conta Gesint. Mesmo já conectado, a pessoa confirma a empresa: só então o
 * nome e o e-mail vão para ela.
 */
async function CompanySignIn({
    company,
    destination,
    me,
    error,
}: {
    company: string;
    destination: string;
    me: TalentMe | null;
    error?: string;
}) {
    const target = await fetchHandoffTarget(company).catch(() => undefined);
    if (!target) {
        return (
            <div className="jb-auth">
                <h1 className="text-title font-light tracking-section text-ink">Portal indisponível</h1>
                <p className="text-body text-muted">
                    {target === null
                        ? "Não encontramos o portal de candidatos dessa empresa."
                        : "Não foi possível abrir o portal da empresa agora. Tente de novo em instantes."}
                </p>
                <SmartLink href="/vagas" className="text-small text-muted hover:text-ink">
                    ← Ver vagas abertas
                </SmartLink>
            </div>
        );
    }
    const name = target.companyName;
    return (
        <div className="jb-auth">
            <div>
                <h1 className="text-title font-light tracking-section text-ink">{`Entrar em ${name}`}</h1>
                <p className="mt-2 text-body text-muted">
                    {`Use sua conta Gesint para acompanhar suas candidaturas no portal de ${name}. É a mesma conta em todas as empresas que usam o Gesint.`}
                </p>
            </div>
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            {me ? (
                <div className="grid gap-4">
                    <p className="text-small text-muted">
                        Conectado como <strong className="font-medium text-ink">{me.fullName}</strong> ({me.email}). Ao
                        continuar, {name} recebe seu nome e seu e-mail para abrir seu acesso no portal dela.
                    </p>
                    <form action="/api/vagas/empresa" method="post">
                        <input type="hidden" name="empresa" value={company}/>
                        <input type="hidden" name="destino" value={destination}/>
                        <button type="submit" className="site-btn site-btn--primary w-full justify-center">
                            {`Continuar para ${name}`}
                        </button>
                    </form>
                    <form action="/api/vagas/sair" method="post" className="text-small text-muted">
                        Não é você?{" "}
                        <button type="submit" className="text-brand hover:text-brand-hover">
                            Sair e usar outra conta
                        </button>
                    </form>
                </div>
            ) : (
                <SignInChoices returnTo={companySignInPath(company, destination)}/>
            )}
            <PrivacyNote/>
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
