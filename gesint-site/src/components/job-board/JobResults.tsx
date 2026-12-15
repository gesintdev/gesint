import {SmartLink} from "@/components/SmartLink";
import {JobCard} from "@/components/job-board/JobCard";
import {JobFilterPanel} from "@/components/job-board/JobFilterPanel";
import {JobPagination} from "@/components/job-board/JobPagination";
import {JobSortSelect} from "@/components/job-board/JobSortSelect";
import {activeChips, type JobFilters, jobsHref, JOBS_PATH} from "@/job-board/filters";
import type {JobSearchResult} from "@/job-board/types";

/** Filtros + lista + paginação. Usado na busca geral e na página de uma empresa. */
export function JobResults({
    filters,
    result,
    basePath = JOBS_PATH,
}: {
    filters: JobFilters;
    result: JobSearchResult;
    basePath?: string;
}) {
    const chips = activeChips(filters, basePath);
    const clearHref = jobsHref(
        filters,
        {
            q: "",
            city: "",
            uf: "",
            modalities: [],
            contracts: [],
            seniorities: [],
            salaryMin: null,
            withSalary: false,
            postedWithin: "",
            pcd: false,
        },
        basePath,
    );
    return (
        <div className="jb-layout">
            <JobFilterPanel filters={filters} facets={result.facets} action={basePath}/>
            <section aria-labelledby="jb-results-title">
                <div className="jb-results-head">
                    <h2 id="jb-results-title" className="jb-results-count" aria-live="polite">
                        <strong>{result.total.toLocaleString("pt-BR")}</strong>{" "}
                        {result.total === 1 ? "vaga encontrada" : "vagas encontradas"}
                    </h2>
                    <JobSortSelect filters={filters} basePath={basePath}/>
                </div>
                {chips.length ? (
                    <div className="jb-chips">
                        {chips.map((chip) => (
                            <SmartLink key={chip.label} href={chip.href} className="jb-chip" aria-label={`Remover filtro ${chip.label}`}>
                                {chip.label}
                                <span aria-hidden className="jb-chip__x">
                                    ×
                                </span>
                            </SmartLink>
                        ))}
                        <SmartLink href={clearHref} className="jb-chip text-brand">
                            Limpar filtros
                        </SmartLink>
                    </div>
                ) : null}
                {result.items.length ? (
                    <div className="jb-list">
                        {result.items.map((job) => (
                            <JobCard key={job.publicSlug} job={job}/>
                        ))}
                    </div>
                ) : (
                    <div className="jb-empty">
                        <p className="jb-empty__title">Nenhuma vaga com esses filtros.</p>
                        <p className="jb-empty__text">
                            Tente outra palavra, tire um filtro ou procure em outra cidade.
                        </p>
                    </div>
                )}
                <JobPagination filters={filters} total={result.total} basePath={basePath}/>
            </section>
        </div>
    );
}

export function JobResultsSkeleton() {
    return (
        <div className="jb-layout" aria-busy="true" aria-label="Carregando vagas">
            <div className="jb-skeleton hidden h-[520px] lg:block"/>
            <div className="grid gap-3">
                <div className="jb-skeleton h-6 w-48"/>
                {Array.from({length: 5}, (_, index) => (
                    <div key={index} className="jb-skeleton h-[132px]"/>
                ))}
            </div>
        </div>
    );
}
