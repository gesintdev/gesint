import "server-only";

import {cacheLife, cacheTag} from "next/cache";
import {headers} from "next/headers";

import {type JobFilters, toBackendQuery} from "@/job-board/filters";
import type {JobCompany, JobDetail, JobLocation, JobSearchResult} from "@/job-board/types";
import {portalApiBaseUrl} from "@/server/collaborator-portal/tokens";

/**
 * Portal de Vagas no gesint-backend (`/api/v1/public/talent`). Só o servidor do site chama; o navegador fala
 * com o site. As leituras são públicas e ficam em cache por pouco tempo; a candidatura nunca é cacheada.
 */

export const TALENT = "/api/v1/public/talent";
export const JOBS_UNAVAILABLE = "As vagas estão indisponíveis agora. Tente de novo em instantes.";

export class JobBoardApiError extends Error {
    constructor(
        readonly status: number,
        message: string,
    ) {
        super(message);
    }
}

export async function readError(response: Response): Promise<string> {
    try {
        const body = (await response.json()) as {message?: string};
        if (body.message) return body.message;
    } catch {
        // corpo vazio ou não JSON
    }
    if (response.status === 429) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
    return JOBS_UNAVAILABLE;
}

async function getJson<T>(path: string): Promise<T | null> {
    let response: Response;
    try {
        response = await fetch(`${portalApiBaseUrl()}${TALENT}${path}`, {headers: {Accept: "application/json"}});
    } catch (error) {
        console.error("[vagas]", path, error);
        throw new JobBoardApiError(503, JOBS_UNAVAILABLE);
    }
    if (response.status === 404) return null;
    if (!response.ok) throw new JobBoardApiError(response.status, await readError(response));
    return (await response.json()) as T;
}

/**
 * Cache curto: vaga que vira confidencial, é encerrada ou cuja empresa é bloqueada some do site em até ~30 s
 * (o backend já responde sem a empresa na hora; aqui só limita quanto tempo o site serve a cópia antiga).
 */
const JOBS_CACHE = {stale: 30, revalidate: 30, expire: 300} as const;

export async function searchJobs(filters: JobFilters): Promise<JobSearchResult> {
    "use cache";
    cacheLife(JOBS_CACHE);
    cacheTag("vagas");
    const result = await getJson<JobSearchResult>(`/jobs?${toBackendQuery(filters)}`);
    if (!result) throw new JobBoardApiError(503, JOBS_UNAVAILABLE);
    return result;
}

/** `null` quando a vaga não existe mais (encerrada, despublicada ou empresa fora do ar). */
export async function findJob(publicSlug: string): Promise<JobDetail | null> {
    "use cache";
    cacheLife(JOBS_CACHE);
    cacheTag("vagas");
    if (!/^[a-z0-9][a-z0-9-]{0,199}$/.test(publicSlug)) return null;
    return getJson<JobDetail>(`/jobs/${publicSlug}`);
}

export async function findCompany(companySlug: string): Promise<JobCompany | null> {
    "use cache";
    cacheLife(JOBS_CACHE);
    cacheTag("vagas");
    if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(companySlug)) return null;
    return getJson<JobCompany>(`/companies/${companySlug}`);
}

export async function listLocations(): Promise<JobLocation[]> {
    "use cache";
    cacheLife("hours");
    cacheTag("vagas");
    return (await getJson<JobLocation[]>("/locations")) ?? [];
}

/** Logo da empresa (só de empresa com vaga aberta e não confidencial). */
export async function fetchCompanyLogo(companySlug: string): Promise<Response | null> {
    if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(companySlug)) return null;
    try {
        const response = await fetch(`${portalApiBaseUrl()}${TALENT}/companies/${companySlug}/logo`);
        return response.ok ? response : null;
    } catch {
        return null;
    }
}

/**
 * Cabeçalhos das chamadas que dependem de quem pede: o IP real (limites por IP no backend) e, com conta,
 * a sessão do candidato em `X-Talent-Session` (nunca em `Authorization`, que é a sessão de empresa).
 */
export async function talentHeaders(session?: string | null): Promise<Headers> {
    const incoming = await headers();
    const ip = incoming.get("x-forwarded-for")?.split(",")[0]?.trim() || incoming.get("x-real-ip");
    const requestHeaders = new Headers({Accept: "application/json"});
    if (ip) requestHeaders.set("X-Forwarded-For", ip);
    if (session) requestHeaders.set("X-Talent-Session", session);
    return requestHeaders;
}

/** Candidatura: repassa o multipart ao backend. Com conta, o e-mail é o da conta e ela já aparece em "Minhas candidaturas". */
export async function submitApplication(
    publicSlug: string,
    body: FormData,
    session?: string | null,
): Promise<{message: string}> {
    if (!/^[a-z0-9][a-z0-9-]{0,199}$/.test(publicSlug)) throw new JobBoardApiError(404, "Vaga não encontrada.");
    const requestHeaders = await talentHeaders(session);
    let response: Response;
    try {
        response = await fetch(`${portalApiBaseUrl()}${TALENT}/jobs/${publicSlug}/applications`, {
            method: "POST",
            headers: requestHeaders,
            body,
            cache: "no-store",
        });
    } catch (error) {
        console.error("[vagas] candidatura", error);
        throw new JobBoardApiError(503, JOBS_UNAVAILABLE);
    }
    if (!response.ok) throw new JobBoardApiError(response.status, await readError(response));
    return (await response.json()) as {message: string};
}
