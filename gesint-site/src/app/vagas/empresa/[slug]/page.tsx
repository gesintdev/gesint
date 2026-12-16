import type {Metadata} from "next";
import {Suspense} from "react";
import {connection} from "next/server";

import {CompanyLogo} from "@/components/job-board/CompanyLogo";
import {JobResults, JobResultsSkeleton} from "@/components/job-board/JobResults";
import {SmartLink} from "@/components/SmartLink";
import {ButtonLink, Container} from "@/components/ui";
import {parseFilters} from "@/job-board/filters";
import {siteUrl} from "@/lib/site-url";
import {findCompany, searchJobs} from "@/server/job-board/backend";

export async function generateMetadata({params}: PageProps<"/vagas/empresa/[slug]">): Promise<Metadata> {
    const {slug} = await params;
    const company = await findCompany(slug).catch(() => null);
    if (!company) return {title: "Empresa sem vagas — Gesint", robots: {index: false}};
    return {
        title: `Vagas em ${company.name} — Gesint`,
        description: `${company.openJobs} ${company.openJobs === 1 ? "vaga aberta" : "vagas abertas"} em ${company.name}.`,
        alternates: {canonical: siteUrl(`/vagas/empresa/${company.slug}`)},
    };
}

/** Vagas de uma empresa no layout do site (a página com o layout da empresa fica no ERP, em /careers). */
export default function CompanyJobsPage({params, searchParams}: PageProps<"/vagas/empresa/[slug]">) {
    return (
        <Container>
            <Suspense fallback={<JobResultsSkeleton/>}>
                <CompanyContent params={params} searchParams={searchParams}/>
            </Suspense>
        </Container>
    );
}

async function CompanyContent({
    params,
    searchParams,
}: {
    params: PageProps<"/vagas/empresa/[slug]">["params"];
    searchParams: PageProps<"/vagas/empresa/[slug]">["searchParams"];
}) {
    await connection(); // "publicada há N dias" depende da hora da requisição
    const {slug} = await params;
    const company = await findCompany(slug).catch(() => null);
    if (!company) {
        return (
            <div className="jb-empty my-12">
                <p className="jb-empty__title">Esta empresa não tem vagas abertas no momento.</p>
                <ButtonLink href="/vagas" className="mt-6">
                    Ver todas as vagas
                </ButtonLink>
            </div>
        );
    }
    const basePath = `/vagas/empresa/${company.slug}`;
    const filters = {...parseFilters(await searchParams), company: company.slug};
    const result = await searchJobs(filters).catch(() => null);
    return (
        <>
            <div className="pt-8 md:pt-12">
                <nav aria-label="Caminho" className="jb-breadcrumb">
                    <SmartLink href="/vagas">Vagas</SmartLink>
                    <span aria-hidden>/</span>
                    <span className="text-ink">{company.name}</span>
                </nav>
                <header className="jb-job__head items-center">
                    <CompanyLogo companySlug={company.slug} companyName={company.name} hasLogo={company.hasLogo} size="lg"/>
                    <div>
                        <h1 className="jb-job__title">{company.name}</h1>
                        <p className="mt-1 text-body text-muted">
                            {`${company.openJobs} ${company.openJobs === 1 ? "vaga aberta" : "vagas abertas"} · `}
                            <a href={company.careersUrl} target="_blank" rel="noopener" className="text-brand hover:text-brand-hover">
                                Página de carreiras ↗
                            </a>
                        </p>
                    </div>
                </header>
            </div>
            {result ? (
                <JobResults filters={filters} result={result} basePath={basePath}/>
            ) : (
                <div className="jb-empty my-10">
                    <p className="jb-empty__title">As vagas estão indisponíveis agora.</p>
                </div>
            )}
        </>
    );
}
