import type {Metadata} from "next";
import {cache, Suspense} from "react";
import {connection} from "next/server";

import {CompanyLogo} from "@/components/job-board/CompanyLogo";
import {JobApplyForm} from "@/components/job-board/JobApplyForm";
import {AccountLink} from "@/components/account/AccountLink";
import {TalentApplicationCard} from "@/components/job-board/TalentApplicationCard";
import {fetchMe, fetchMyApplications, readTalentSession} from "@/server/job-board/account";
import {JobCard, JobTags} from "@/components/job-board/JobCard";
import {JobPostingJsonLd} from "@/components/job-board/JobPostingJsonLd";
import {PlainMarkdown} from "@/components/job-board/PlainMarkdown";
import {SmartLink} from "@/components/SmartLink";
import {ButtonLink, Container} from "@/components/ui";
import {
    companyLabel,
    CONTRACT_LABELS,
    locationLabel,
    MODALITY_LABELS,
    postedLabel,
    salaryLabel,
    SENIORITY_LABELS,
} from "@/job-board/format";
import type {JobDetail} from "@/job-board/types";
import {siteUrl} from "@/lib/site-url";
import {findJob} from "@/server/job-board/backend";

export async function generateMetadata({params}: PageProps<"/vagas/[slug]">): Promise<Metadata> {
    const {slug} = await params;
    const job = await findJob(slug).catch(() => null);
    if (!job) return {title: "Vaga encerrada — Gesint", robots: {index: false}};
    const company = companyLabel(job.summary);
    const description = `${job.summary.jobTitle} em ${company}. ${locationLabel(job.summary)}.`;
    return {
        title: `${job.summary.jobTitle} — ${company} | Vagas Gesint`,
        description,
        alternates: {canonical: siteUrl(`/vagas/${job.summary.publicSlug}`)},
        openGraph: {title: job.summary.jobTitle, description, type: "website", url: siteUrl(`/vagas/${job.summary.publicSlug}`)},
    };
}

export default function JobPage({params}: PageProps<"/vagas/[slug]">) {
    return (
        <Container>
            <Suspense fallback={<JobSkeleton/>}>
                <JobContent params={params}/>
            </Suspense>
        </Container>
    );
}

async function JobContent({params}: {params: PageProps<"/vagas/[slug]">["params"]}) {
    await connection(); // "publicada há N dias" depende da hora da requisição
    const {slug} = await params;
    let job: JobDetail | null;
    try {
        job = await findJob(slug);
    } catch {
        return (
            <div className="jb-empty my-12">
                <p className="jb-empty__title">A vaga está indisponível agora.</p>
                <p className="jb-empty__text">Tente de novo em instantes.</p>
            </div>
        );
    }
    if (!job) return <ClosedJob/>;

    const summary = job.summary;
    const company = companyLabel(summary);
    const salary = salaryLabel(summary);
    const posted = postedLabel(summary.publishedAt);
    // Listas do cadastro da vaga (campos de vários valores, separados por ";" ou quebra de linha).
    const lists: [string, string | null][] = [
        ["Atividades", job.activities],
        ["Responsabilidades", job.assignments],
        ["Requisitos", job.requirements],
        ["Benefícios", job.benefits],
    ];

    return (
        <div className="jb-job">
            <JobPostingJsonLd job={job} url={siteUrl(`/vagas/${summary.publicSlug}`)}/>
            <header className="jb-job__top">
                <div className="min-w-0">
                    <nav aria-label="Caminho" className="jb-breadcrumb">
                        <SmartLink href="/vagas">Vagas</SmartLink>
                        <span aria-hidden>/</span>
                        <span className="truncate text-ink">{summary.jobTitle}</span>
                    </nav>
                    <div className="jb-job__head">
                        <CompanyLogo companySlug={summary.companySlug} companyName={company} hasLogo={summary.companyHasLogo} size="lg"/>
                        <div className="min-w-0">
                            <h1 className="jb-job__title">{summary.jobTitle}</h1>
                            <p className="mt-1.5 text-body text-muted">
                                {summary.companySlug ? (
                                    <SmartLink href={`/vagas/empresa/${summary.companySlug}`} className="hover:text-ink">
                                        {company}
                                    </SmartLink>
                                ) : (
                                    company
                                )}
                                {" · "}
                                {locationLabel(summary)}
                            </p>
                            <JobTags job={summary}/>
                        </div>
                    </div>
                </div>
                <div className="mt-6 flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 lg:mt-0 lg:flex-col lg:items-end">
                    {salary ? <p className="text-title-sm font-light text-ink">{salary}</p> : null}
                    <ButtonLink href="#candidatar" className="site-btn--stage">
                        <Suspense fallback="Candidatar-se">
                            <ApplyButtonLabel slug={summary.publicSlug}/>
                        </Suspense>
                    </ButtonLink>
                </div>
            </header>

            <article className="jb-job__body">
                {job.description ? (
                    <section className="jb-section">
                        <h2 className="jb-section__title">Sobre a vaga</h2>
                        <div className="jb-prose">
                            <PlainMarkdown text={job.description}/>
                        </div>
                    </section>
                ) : null}
                {lists.map(([title, text]) => {
                    const items = splitItems(text);
                    return items.length ? (
                        <section key={title} className="jb-section">
                            <h2 className="jb-section__title">{title}</h2>
                            <ul className="jb-prose list-disc space-y-1.5 pl-5">
                                {items.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </section>
                    ) : null;
                })}

                <section id="candidatar" className="jb-apply scroll-mt-28">
                    <Suspense fallback={<div className="jb-skeleton h-96"/>}>
                        <ApplySection job={job} companyName={summary.confidential ? "a empresa" : company}/>
                    </Suspense>
                </section>

                {job.similar.length ? (
                    <section className="jb-section">
                        <h2 className="jb-section__title">Vagas parecidas</h2>
                        <div className="jb-list xl:grid-cols-2">
                            {job.similar.map((item) => (
                                <JobCard key={item.publicSlug} job={item}/>
                            ))}
                        </div>
                    </section>
                ) : null}
            </article>

            <aside className="jb-aside">
                <dl className="jb-facts">
                    <Fact label="Salário" value={salary ?? "A combinar"}/>
                    <Fact label="Modelo" value={summary.workModality ? MODALITY_LABELS[summary.workModality] : null}/>
                    <Fact label="Contrato" value={summary.contractType ? CONTRACT_LABELS[summary.contractType] : null}/>
                    <Fact label="Nível" value={summary.seniorityLevel ? SENIORITY_LABELS[summary.seniorityLevel] : null}/>
                    <Fact label="Local" value={locationLabel(summary)}/>
                    <Fact label="Área" value={job.department}/>
                    <Fact label="Jornada" value={job.workSchedule}/>
                    <Fact label="Publicação" value={posted}/>
                </dl>
                {job.returnSlaDays ? (
                    <p className="jb-note">
                        {`A empresa costuma dar retorno em até ${job.returnSlaDays} ${job.returnSlaDays === 1 ? "dia útil" : "dias úteis"}.`}
                    </p>
                ) : null}
                {summary.companySlug ? (
                    <div className="jb-facts">
                        <p className="text-ui font-medium text-ink">{company}</p>
                        <SmartLink href={`/vagas/empresa/${summary.companySlug}`} className="cp-link">
                            Ver todas as vagas da empresa
                        </SmartLink>
                        {job.companyCareersUrl ? (
                            <a href={job.companyCareersUrl} className="cp-link" target="_blank" rel="noopener">
                                Página de carreiras da empresa ↗
                            </a>
                        ) : null}
                    </div>
                ) : (
                    <p className="jb-note">
                        Vaga confidencial: a empresa se identifica a você no contato do processo seletivo.
                    </p>
                )}
            </aside>
        </div>
    );
}

/** Conta do candidato, uma vez por requisição (seção de candidatura e botões usam a mesma). */
const loadAccount = cache(async () => {
    const session = await readTalentSession();
    if (!session) return {me: null, applications: null};
    const [me, applications] = await Promise.all([
        fetchMe(session).catch(() => null),
        fetchMyApplications(session).catch(() => null),
    ]);
    return {me, applications};
});

/** Texto do botão que leva à candidatura: muda depois que a pessoa logada já se candidatou. */
async function ApplyButtonLabel({slug}: {slug: string}) {
    const {me, applications} = await loadAccount();
    return me && applications?.some((item) => item.publicSlug === slug) ? "Ver minha candidatura" : "Candidatar-se";
}

/**
 * Candidatura. Com conta: se já se candidatou, mostra a etapa em vez do formulário; senão, o formulário vem
 * com nome e e-mail da conta (o e-mail é o da conta). Sem conta: convite para entrar ou criar a conta; a
 * candidatura só vale com o e-mail confirmado.
 */
async function ApplySection({job, companyName}: {job: JobDetail; companyName: string}) {
    const slug = job.summary.publicSlug;
    const {me, applications} = await loadAccount();
    const applied = applications?.find((item) => item.publicSlug === slug);
    if (me && applied) {
        return (
            <div className="grid gap-4">
                <p className="text-title-sm font-light tracking-section text-ink">Você já se candidatou a esta vaga.</p>
                <TalentApplicationCard application={applied}/>
                <SmartLink href="/vagas/minhas-candidaturas" className="cp-link">
                    Ver todas as minhas candidaturas
                </SmartLink>
            </div>
        );
    }
    if (!me) {
        const returnTo = `/vagas/${slug}#candidatar`;
        return (
            <div className="grid gap-4">
                <div>
                    <p className="text-title-sm font-light tracking-section text-ink">Candidatar-se</p>
                    <p className="mt-1 text-ui text-muted">{job.summary.jobTitle}</p>
                </div>
                <p className="text-body text-muted">
                    Para se candidatar, entre na sua conta Gesint. É grátis, vale para todas as empresas que usam o
                    Gesint e você acompanha cada etapa do processo.
                </p>
                <div className="flex flex-wrap gap-3">
                    <AccountLink page="/account/login" returnTo={returnTo} className="site-btn site-btn--primary">
                        Entrar para se candidatar
                    </AccountLink>
                    <AccountLink page="/account/signup" returnTo={returnTo} className="site-btn site-btn--outline">
                        Criar conta
                    </AccountLink>
                </div>
            </div>
        );
    }
    return (
        <JobApplyForm
            publicSlug={slug}
            jobTitle={job.summary.jobTitle}
            companyName={companyName}
            privacyNotice={<PlainMarkdown text={job.privacy.notice}/>}
            talentPoolMonths={job.privacy.talentPoolMonths}
            account={me}
        />
    );
}

function splitItems(text: string | null): string[] {
    if (!text) return [];
    return [...new Set(text.split(/\r?\n|;/).map((item) => item.trim()).filter(Boolean))];
}

function Fact({label, value}: {label: string; value: string | null}) {
    if (!value) return null;
    return (
        <div className="jb-fact">
            <dt>{label}</dt>
            <dd>{value}</dd>
        </div>
    );
}

function ClosedJob() {
    return (
        <div className="jb-empty my-12">
            <p className="jb-empty__title">Esta vaga não está mais disponível.</p>
            <p className="jb-empty__text">
                Ela pode ter sido preenchida ou encerrada pela empresa. Veja outras vagas abertas.
            </p>
            <ButtonLink href="/vagas" className="mt-6">
                Ver vagas abertas
            </ButtonLink>
        </div>
    );
}

function JobSkeleton() {
    return (
        <div className="jb-job" aria-busy="true" aria-label="Carregando vaga">
            <div className="grid gap-4">
                <div className="jb-skeleton h-5 w-40"/>
                <div className="jb-skeleton h-24"/>
                <div className="jb-skeleton h-64"/>
            </div>
            <div className="jb-skeleton hidden h-80 lg:block"/>
        </div>
    );
}
