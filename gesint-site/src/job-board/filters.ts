import {
    CONTRACT_LABELS,
    MODALITY_LABELS,
    POSTED_WITHIN_LABELS,
    SENIORITY_LABELS,
} from "@/job-board/format";
import type {ContractType, SeniorityLevel, WorkModality} from "@/job-board/types";

/**
 * Filtros do Portal de Vagas na URL (`/vagas?q=analista&uf=GO&modelo=REMOTO`). Dá para compartilhar e o Google
 * indexa. A URL nunca leva dado pessoal: só o que a pessoa escolheu no filtro.
 */

export const JOBS_PATH = "/vagas";
export const PAGE_SIZE = 20;

export type JobFilters = {
    q: string;
    uf: string;
    city: string;
    modalities: WorkModality[];
    contracts: ContractType[];
    seniorities: SeniorityLevel[];
    salaryMin: number | null;
    withSalary: boolean;
    postedWithin: string;
    pcd: boolean;
    company: string;
    sort: string;
    /** Começa em 1 na URL. */
    page: number;
};

type RawParams = Record<string, string | string[] | undefined>;

const MODALITIES = Object.keys(MODALITY_LABELS) as WorkModality[];
const CONTRACTS = Object.keys(CONTRACT_LABELS) as ContractType[];
const SENIORITIES = Object.keys(SENIORITY_LABELS) as SeniorityLevel[];
const SORTS = ["relevancia", "recentes", "salario"];
const MAX_TEXT = 80;

function first(value: string | string[] | undefined): string {
    const raw = Array.isArray(value) ? value[0] : value;
    return (raw ?? "").trim().slice(0, MAX_TEXT);
}

function many<T extends string>(value: string | string[] | undefined, allowed: readonly T[]): T[] {
    const raw = (Array.isArray(value) ? value : value ? [value] : []).flatMap((item) => item.split(","));
    const picked = raw.map((item) => item.trim().toUpperCase()).filter((item): item is T => allowed.includes(item as T));
    return [...new Set(picked)];
}

export function parseFilters(params: RawParams): JobFilters {
    const uf = first(params.uf).toUpperCase();
    const salary = Number.parseInt(first(params.salario).replace(/\D/g, ""), 10);
    const page = Number.parseInt(first(params.pagina), 10);
    const posted = first(params.publicada);
    const sort = first(params.ordem);
    const company = first(params.empresa).toLowerCase();
    return {
        q: first(params.q),
        uf: /^[A-Z]{2}$/.test(uf) ? uf : "",
        city: first(params.cidade),
        modalities: many(params.modelo, MODALITIES),
        contracts: many(params.contrato, CONTRACTS),
        seniorities: many(params.nivel, SENIORITIES),
        salaryMin: Number.isFinite(salary) && salary > 0 ? salary : null,
        withSalary: first(params.com_salario) === "1",
        postedWithin: posted in POSTED_WITHIN_LABELS ? posted : "",
        pcd: first(params.pcd) === "1",
        company: /^[a-z0-9-]{1,100}$/.test(company) ? company : "",
        sort: SORTS.includes(sort) ? sort : "relevancia",
        page: Number.isFinite(page) && page > 1 ? Math.min(page, 200) : 1,
    };
}

/** Query do backend (`/api/v1/public/talent/jobs`). */
export function toBackendQuery(filters: JobFilters): string {
    const query = new URLSearchParams();
    if (filters.q) query.set("q", filters.q);
    if (filters.uf) query.set("uf", filters.uf);
    if (filters.city) query.set("city", filters.city);
    for (const item of filters.modalities) query.append("workModality", item);
    for (const item of filters.contracts) query.append("contractType", item);
    for (const item of filters.seniorities) query.append("seniorityLevel", item);
    if (filters.salaryMin) query.set("salaryMin", String(filters.salaryMin));
    if (filters.withSalary) query.set("withSalary", "true");
    if (filters.postedWithin) query.set("postedWithinDays", filters.postedWithin);
    if (filters.pcd) query.set("affirmativePcd", "true");
    if (filters.company) query.set("company", filters.company);
    if (filters.sort !== "relevancia") query.set("sort", filters.sort);
    query.set("page", String(filters.page - 1));
    query.set("size", String(PAGE_SIZE));
    return query.toString();
}

/** Link da listagem com os filtros (e as mudanças pedidas). Página volta para 1 quando o filtro muda. */
export function jobsHref(filters: JobFilters, changes: Partial<JobFilters> = {}, basePath: string = JOBS_PATH): string {
    const next = {...filters, page: 1, ...changes};
    const query = new URLSearchParams();
    if (next.q) query.set("q", next.q);
    if (next.uf) query.set("uf", next.uf);
    if (next.city) query.set("cidade", next.city);
    if (next.modalities.length) query.set("modelo", next.modalities.join(","));
    if (next.contracts.length) query.set("contrato", next.contracts.join(","));
    if (next.seniorities.length) query.set("nivel", next.seniorities.join(","));
    if (next.salaryMin) query.set("salario", String(next.salaryMin));
    if (next.withSalary) query.set("com_salario", "1");
    if (next.postedWithin) query.set("publicada", next.postedWithin);
    if (next.pcd) query.set("pcd", "1");
    if (next.company && basePath === JOBS_PATH) query.set("empresa", next.company);
    if (next.sort !== "relevancia") query.set("ordem", next.sort);
    if (next.page > 1) query.set("pagina", String(next.page));
    const text = query.toString();
    return text ? `${basePath}?${text}` : basePath;
}

export function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export type FilterChip = {label: string; href: string};

/** Filtros ativos, cada um com o link que o remove. */
export function activeChips(filters: JobFilters, basePath: string = JOBS_PATH): FilterChip[] {
    const chips: FilterChip[] = [];
    const href = (changes: Partial<JobFilters>) => jobsHref(filters, changes, basePath);
    if (filters.q) chips.push({label: `“${filters.q}”`, href: href({q: ""})});
    if (filters.city) chips.push({label: filters.city, href: href({city: ""})});
    if (filters.uf) chips.push({label: filters.uf, href: href({uf: ""})});
    for (const item of filters.modalities) {
        chips.push({label: MODALITY_LABELS[item], href: href({modalities: toggle(filters.modalities, item)})});
    }
    for (const item of filters.contracts) {
        chips.push({label: CONTRACT_LABELS[item], href: href({contracts: toggle(filters.contracts, item)})});
    }
    for (const item of filters.seniorities) {
        chips.push({label: SENIORITY_LABELS[item], href: href({seniorities: toggle(filters.seniorities, item)})});
    }
    if (filters.salaryMin) {
        chips.push({label: `A partir de R$ ${filters.salaryMin.toLocaleString("pt-BR")}`, href: href({salaryMin: null})});
    }
    if (filters.withSalary) chips.push({label: "Com salário informado", href: href({withSalary: false})});
    if (filters.postedWithin) {
        chips.push({label: POSTED_WITHIN_LABELS[filters.postedWithin], href: href({postedWithin: ""})});
    }
    if (filters.pcd) chips.push({label: "Vagas afirmativas PcD", href: href({pcd: false})});
    return chips;
}
