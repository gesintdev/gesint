export type JobVacancySeniority = "JUNIOR" | "PLENO" | "SENIOR";

export type JobVacancyWorkModality = "PRESENCIAL" | "HIBRIDO" | "REMOTO";

export type JobVacancyContractType = "CLT" | "PJ" | "ESTAGIO" | "TEMPORARIO" | "FREELANCER";

export type JobBoardKey = "CATHO" | "INDEED" | "LINKEDIN" | "INFOJOBS" | "VAGAS_COM";

export class JobVacancy {
    id!: string;
    code!: number;
    status!: "ACTIVE" | "INACTIVE" | "DELETED";
    jobPositionId?: string | null;
    jobTitle!: string;
    positionsCount!: number;
    description?: string;
    activities?: string;
    assignments?: string;
    requirements?: string;
    requirementItems?: string[];
    benefits?: string;
    department?: string;
    location?: string;
    workModality?: JobVacancyWorkModality;
    contractType?: JobVacancyContractType;
    workSchedule?: string;
    seniorityLevel?: JobVacancySeniority;
    salary?: number;
    salaryMax?: number;
    expectedCompletionDate?: string;
    targetBoards?: JobBoardKey[];
    slug?: string | null;
    isPublic?: boolean;
    publishedAt?: string | null;
    recruiterCollaboratorId?: string | null;
    requestingManagerCollaboratorId?: string | null;
    interviewerCollaboratorIds?: string[];
    candidateReturnSlaBusinessDays?: number;
    affirmativePcd?: boolean;
    publishGoogleJobs?: boolean;
    /** Entra no Portal de Vagas Gesint (vitrine geral do site). */
    jobBoard?: boolean;
    /** No Portal de Vagas a empresa não aparece. */
    confidential?: boolean;
    stateId?: string | null;
    stateCode?: string | null;
    cityId?: string | null;
    cityName?: string | null;
    candidateCount?: number;
    createdAt?: string;
    updatedAt?: string;
}

export class JobVacancyCreateDto {
    jobPositionId?: string | null;
    jobTitle!: string;
    positionsCount!: number;
    description?: string;
    activities?: string;
    assignments?: string;
    requirements?: string;
    requirementItems?: string[];
    benefits?: string;
    department?: string;
    location?: string;
    workModality?: JobVacancyWorkModality;
    contractType?: JobVacancyContractType;
    workSchedule?: string;
    seniorityLevel?: JobVacancySeniority;
    salary?: string | number;
    salaryMax?: string | number;
    expectedCompletionDate?: string;
    targetBoards?: JobBoardKey[];
    slug?: string;
    isPublic?: boolean;
    recruiterCollaboratorId?: string | null;
    requestingManagerCollaboratorId?: string | null;
    interviewerCollaboratorIds?: string[];
    candidateReturnSlaBusinessDays?: number;
    affirmativePcd?: boolean;
    publishGoogleJobs?: boolean;
    jobBoard?: boolean;
    confidential?: boolean;
    stateId?: string;
    cityId?: string;
}
