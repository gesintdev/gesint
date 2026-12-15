import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {TalentApplicationCard} from "@/components/job-board/TalentApplicationCard";
import {SmartLink} from "@/components/SmartLink";
import {ButtonLink, Container} from "@/components/ui";
import {fetchMe, fetchMyApplications, readTalentSession} from "@/server/job-board/account";

export const metadata: Metadata = {
    title: "Minhas candidaturas — Vagas Gesint",
    robots: {index: false},
};

const SIGN_IN = "/vagas/entrar?voltar=/vagas/minhas-candidaturas";

/** Candidaturas do candidato em todas as empresas, com a etapa de cada processo. Só com login. */
export default function MyApplicationsPage() {
    return (
        <Container>
            <Suspense fallback={<ApplicationsSkeleton/>}>
                <MyApplications/>
            </Suspense>
        </Container>
    );
}

async function MyApplications() {
    const session = await readTalentSession();
    if (!session) redirect(SIGN_IN);
    const [me, applications] = await Promise.all([
        fetchMe(session).catch(() => undefined),
        fetchMyApplications(session).catch(() => undefined),
    ]);
    if (me === null || applications === null) redirect(SIGN_IN);
    if (!me || !applications) {
        return (
            <div className="jb-empty my-12">
                <p className="jb-empty__title">Suas candidaturas estão indisponíveis agora.</p>
                <p className="jb-empty__text">Tente de novo em instantes.</p>
            </div>
        );
    }
    return (
        <div className="py-8 md:py-12">
            <nav aria-label="Caminho" className="jb-breadcrumb">
                <SmartLink href="/vagas">Vagas</SmartLink>
                <span aria-hidden>/</span>
                <span className="text-ink">Minhas candidaturas</span>
            </nav>
            <header className="mt-5 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="jb-job__title">Minhas candidaturas</h1>
                    <p className="mt-1.5 text-body text-muted">{`${me.fullName} · ${me.email}`}</p>
                </div>
                <form action="/api/vagas/sair" method="post">
                    <button type="submit" className="site-btn site-btn--outline">
                        Sair
                    </button>
                </form>
            </header>

            {applications.length ? (
                <div className="jb-list mt-8">
                    {applications.map((application, index) => (
                        <TalentApplicationCard key={`${application.publicSlug ?? application.jobTitle}-${index}`} application={application}/>
                    ))}
                </div>
            ) : (
                <div className="jb-empty mt-8">
                    <p className="jb-empty__title">Nenhuma candidatura por aqui ainda.</p>
                    <p className="jb-empty__text">
                        {`Aparecem aqui as candidaturas feitas com o e-mail ${me.email}. Candidate-se a uma vaga com a conta conectada e acompanhe cada etapa.`}
                    </p>
                    <ButtonLink href="/vagas" className="mt-6">
                        Ver vagas abertas
                    </ButtonLink>
                </div>
            )}
            <p className="mt-8 text-small text-muted">
                Os dados de cada candidatura ficam com a empresa da vaga. Para corrigir ou excluir uma candidatura, fale
                com a empresa pelo contato do processo seletivo.
            </p>
        </div>
    );
}

function ApplicationsSkeleton() {
    return (
        <div className="grid gap-3 py-12" aria-busy="true" aria-label="Carregando candidaturas">
            <div className="jb-skeleton h-10 w-72"/>
            {Array.from({length: 3}, (_, index) => (
                <div key={index} className="jb-skeleton h-[150px]"/>
            ))}
        </div>
    );
}
