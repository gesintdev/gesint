/** Respostas do Portal de Vagas no gesint-backend (`/api/v1/public/talent`). Só dados públicos. */

export type WorkModality = "PRESENCIAL" | "HIBRIDO" | "REMOTO";
export type ContractType = "CLT" | "PJ" | "ESTAGIO" | "TEMPORARIO" | "FREELANCER";
export type SeniorityLevel = "JUNIOR" | "PLENO" | "SENIOR";

export type JobSummary = {
    publicSlug: string;
    jobTitle: string;
    confidential: boolean;
    companyName: string | null;
    companySlug: string | null;
    companyHasLogo: boolean;
    cityName: string | null;
    stateCode: string | null;
    locationText: string | null;
    workModality: WorkModality | null;
    contractType: ContractType | null;
    seniorityLevel: SeniorityLevel | null;
    salaryMin: number | null;
    salaryMax: number | null;
    affirmativePcd: boolean;
    publishedAt: string | null;
};

export type JobFacets = {
    workModality: Record<string, number>;
    contractType: Record<string, number>;
    seniorityLevel: Record<string, number>;
    stateCode: Record<string, number>;
};

export type JobSearchResult = {
    items: JobSummary[];
    page: number;
    size: number;
    total: number;
    facets: JobFacets;
};

export type JobPrivacy = {
    notice: string;
    version: string;
    talentPoolMonths: number;
};

export type JobDetail = {
    summary: JobSummary;
    department: string | null;
    workSchedule: string | null;
    description: string | null;
    activities: string | null;
    assignments: string | null;
    requirements: string | null;
    benefits: string | null;
    returnSlaDays: number | null;
    expectedCompletionDate: string | null;
    publishGoogleJobs: boolean;
    companyCareersUrl: string | null;
    privacy: JobPrivacy;
    similar: JobSummary[];
};

export type JobCompany = {
    slug: string;
    name: string;
    hasLogo: boolean;
    careersUrl: string;
    openJobs: number;
};

export type JobLocation = {
    cityName: string;
    stateCode: string;
    jobs: number;
};

/** Conta do candidato (o que ela mostra a ele mesmo). */
export type TalentMe = {
    fullName: string;
    email: string;
};

export type TalentTimelineStep = {
    key: string;
    label: string;
    /** `done`, `current` ou `pending`. */
    state: string;
};

/** Uma candidatura em "Minhas candidaturas". Vaga confidencial vem sem empresa e sem link do portal dela. */
export type TalentApplication = {
    publicSlug: string | null;
    jobTitle: string;
    companyName: string | null;
    confidential: boolean;
    location: string | null;
    appliedAt: string | null;
    stageKey: string;
    stageLabel: string;
    resultLabel: string | null;
    timeline: TalentTimelineStep[];
    offerPending: boolean;
    companyPortalUrl: string | null;
};
