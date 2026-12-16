"use client";

import {useRouter} from "next/navigation";

import {Listbox} from "@/components/Listbox";
import {type JobFilters, jobsHref, JOBS_PATH} from "@/job-board/filters";
import {SORT_LABELS} from "@/job-board/format";

const OPTIONS = Object.entries(SORT_LABELS).map(([value, label]) => ({value, label}));

/** Ordenação da lista. Troca a URL na hora; mantém os filtros. */
export function JobSortSelect({filters, basePath = JOBS_PATH}: {filters: JobFilters; basePath?: string}) {
    const router = useRouter();
    return (
        <div className="flex items-center gap-2 text-small text-muted">
            <span aria-hidden>Ordenar por</span>
            <Listbox
                aria-label="Ordenar vagas por"
                variant="compact"
                align="end"
                value={filters.sort}
                options={OPTIONS}
                onValueChange={(sort) => router.push(jobsHref(filters, {sort}, basePath))}
            />
        </div>
    );
}
