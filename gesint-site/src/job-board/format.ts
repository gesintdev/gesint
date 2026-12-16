import type {ContractType, JobSummary, SeniorityLevel, WorkModality} from "@/job-board/types";

/** Textos e formatos do Portal de Vagas (tela e JSON-LD). */

export const MODALITY_LABELS: Record<WorkModality, string> = {
    PRESENCIAL: "Presencial",
    HIBRIDO: "Híbrido",
    REMOTO: "Remoto",
};

export const CONTRACT_LABELS: Record<ContractType, string> = {
    CLT: "CLT",
    PJ: "PJ",
    ESTAGIO: "Estágio",
    TEMPORARIO: "Temporário",
    FREELANCER: "Freelancer",
};

export const SENIORITY_LABELS: Record<SeniorityLevel, string> = {
    JUNIOR: "Júnior",
    PLENO: "Pleno",
    SENIOR: "Sênior",
};

export const POSTED_WITHIN_LABELS: Record<string, string> = {
    "1": "Últimas 24 horas",
    "3": "Últimos 3 dias",
    "7": "Últimos 7 dias",
    "30": "Últimos 30 dias",
};

export const SORT_LABELS: Record<string, string> = {
    relevancia: "Mais relevantes",
    recentes: "Mais recentes",
    salario: "Maior salário",
};

/** As 27 UFs, na ordem alfabética das siglas. */
export const UFS = [
    "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ",
    "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
];

export const CONFIDENTIAL_COMPANY = "Empresa confidencial";

const money = new Intl.NumberFormat("pt-BR", {style: "currency", currency: "BRL", maximumFractionDigits: 0});

export function salaryLabel(job: Pick<JobSummary, "salaryMin" | "salaryMax">): string | null {
    const {salaryMin, salaryMax} = job;
    if (salaryMin != null && salaryMax != null && salaryMax > salaryMin) {
        return `${money.format(salaryMin)} a ${money.format(salaryMax)}`;
    }
    const single = salaryMax ?? salaryMin;
    return single != null ? money.format(single) : null;
}

/** Local para a tela: remoto não precisa de cidade; senão "Cidade, UF" ou o texto livre da vaga. */
export function locationLabel(job: Pick<JobSummary, "cityName" | "stateCode" | "locationText" | "workModality">): string {
    const place = job.cityName && job.stateCode ? `${job.cityName}, ${job.stateCode}` : job.locationText;
    if (job.workModality === "REMOTO") return place ? `Remoto · ${place}` : "Remoto";
    return place || "Local a combinar";
}

export function companyLabel(job: Pick<JobSummary, "confidential" | "companyName">): string {
    return job.confidential || !job.companyName ? CONFIDENTIAL_COMPANY : job.companyName;
}

/** "hoje", "ontem", "há 5 dias", "há 3 semanas"... Datas no fuso de Brasília. */
export function postedLabel(publishedAt: string | null, now: Date = new Date()): string | null {
    if (!publishedAt) return null;
    const day = (date: Date) =>
        new Date(date.toLocaleDateString("en-CA", {timeZone: "America/Sao_Paulo"})).getTime();
    const days = Math.max(0, Math.round((day(now) - day(new Date(publishedAt))) / 86_400_000));
    if (days === 0) return "Publicada hoje";
    if (days === 1) return "Publicada ontem";
    if (days < 7) return `Publicada há ${days} dias`;
    if (days < 30) {
        const weeks = Math.floor(days / 7);
        return `Publicada há ${weeks} ${weeks === 1 ? "semana" : "semanas"}`;
    }
    const months = Math.floor(days / 30);
    return `Publicada há ${months} ${months === 1 ? "mês" : "meses"}`;
}

export function initials(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("");
}
