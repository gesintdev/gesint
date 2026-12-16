import type {Metadata} from "next";
import {Suspense} from "react";
import {connection} from "next/server";

import {JobAccountLink} from "@/components/job-board/JobAccountLink";
import {JobResults, JobResultsSkeleton} from "@/components/job-board/JobResults";
import {JobSearchForm} from "@/components/job-board/JobSearchForm";
import {Container} from "@/components/ui";
import {parseFilters} from "@/job-board/filters";
import {listLocations, searchJobs} from "@/server/job-board/backend";
import {siteUrl} from "@/lib/site-url";

export const metadata: Metadata = {
    title: "Vagas de emprego — Gesint",
    description:
        "Vagas de empresas que usam o Gesint. Busque por cargo, cidade, modelo de trabalho, tipo de contrato e faixa salarial.",
    alternates: {canonical: siteUrl("/vagas")},
};

/** Portal de Vagas: vagas de todas as empresas que usam o Gesint (ver docs/analise/plano-portal-de-vagas-2026-12-15.md). */
export default function JobsPage({searchParams}: PageProps<"/vagas">) {
    return (
        <>
            <section className="jb-hero">
                <Container>
                    <div className="jb-hero__inner">
                        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                            <h1 className="jb-title">Encontre sua próxima vaga</h1>
                            <Suspense fallback={null}>
                                <JobAccountLink/>
                            </Suspense>
                        </div>
                        <p className="jb-subtitle">
                            Vagas abertas de empresas que fazem a gestão de pessoas com o Gesint. Crie sua conta grátis e candidate-se em poucos minutos.
                        </p>
                        <Suspense fallback={<div className="jb-search jb-skeleton h-[66px]"/>}>
                            <SearchBar searchParams={searchParams}/>
                        </Suspense>
                    </div>
                </Container>
            </section>
            <Container>
                <Suspense fallback={<JobResultsSkeleton/>}>
                    <Results searchParams={searchParams}/>
                </Suspense>
            </Container>
        </>
    );
}

async function SearchBar({searchParams}: {searchParams: PageProps<"/vagas">["searchParams"]}) {
    const filters = parseFilters(await searchParams);
    const locations = await listLocations().catch(() => []);
    return <JobSearchForm filters={filters} locations={locations}/>;
}

async function Results({searchParams}: {searchParams: PageProps<"/vagas">["searchParams"]}) {
    await connection(); // "publicada há N dias" depende da hora da requisição
    const filters = parseFilters(await searchParams);
    const result = await searchJobs(filters).catch(() => null);
    if (!result) {
        return (
            <div className="jb-empty my-10">
                <p className="jb-empty__title">As vagas estão indisponíveis agora.</p>
                <p className="jb-empty__text">Tente de novo em instantes.</p>
            </div>
        );
    }
    return <JobResults filters={filters} result={result}/>;
}
