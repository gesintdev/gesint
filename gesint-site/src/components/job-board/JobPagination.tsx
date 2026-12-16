import {SmartLink} from "@/components/SmartLink";
import {type JobFilters, jobsHref, JOBS_PATH, PAGE_SIZE} from "@/job-board/filters";

/** Paginação com links (rastreável e funciona sem JavaScript): anterior, até 5 páginas próximas e próxima. */
export function JobPagination({filters, total, basePath = JOBS_PATH}: {filters: JobFilters; total: number; basePath?: string}) {
    const pages = Math.min(200, Math.ceil(total / PAGE_SIZE));
    if (pages <= 1) return null;
    const current = Math.min(filters.page, pages);
    const start = Math.max(1, Math.min(current - 2, pages - 4));
    const numbers = Array.from({length: Math.min(5, pages)}, (_, index) => start + index);
    const href = (page: number) => jobsHref(filters, {page}, basePath);
    return (
        <nav aria-label="Páginas de resultados" className="jb-pagination">
            <SmartLink href={href(current - 1)} className="jb-page" aria-disabled={current === 1 ? "true" : undefined}>
                Anterior
            </SmartLink>
            {numbers.map((page) => (
                <SmartLink key={page} href={href(page)} className="jb-page" aria-current={page === current ? "page" : undefined}>
                    {page}
                </SmartLink>
            ))}
            <SmartLink href={href(current + 1)} className="jb-page" aria-disabled={current === pages ? "true" : undefined}>
                Próxima
            </SmartLink>
        </nav>
    );
}
