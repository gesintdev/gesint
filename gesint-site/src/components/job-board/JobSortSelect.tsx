"use client";

import {useRouter} from "next/navigation";

import {type JobFilters, jobsHref, JOBS_PATH} from "@/job-board/filters";
import {SORT_LABELS} from "@/job-board/format";

/** Ordenação da lista. Troca a URL na hora; mantém os filtros. */
export function JobSortSelect({filters, basePath = JOBS_PATH}: {filters: JobFilters; basePath?: string}) {
    const router = useRouter();
    return (
        <label className="flex items-center gap-2 text-small text-muted">
            Ordenar por
            <select
                value={filters.sort}
                onChange={(event) => router.push(jobsHref(filters, {sort: event.target.value}, basePath))}
                className="jb-input h-9 w-auto cursor-pointer pr-8"
            >
                {Object.entries(SORT_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                        {label}
                    </option>
                ))}
            </select>
        </label>
    );
}
