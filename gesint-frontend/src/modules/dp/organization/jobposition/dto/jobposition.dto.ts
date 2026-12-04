import type {
    JobPositionBehavioralProfile,
    JobPositionBehavioralTraits,
} from "@/modules/dp/organization/jobposition/behavioralprofile/dto/job-position-behavioral-profile.dto";

export type JobPositionNature = "OPERATIONAL" | "TECHNICAL" | "SPECIALIST" | "LEADERSHIP" | "EXECUTIVE";

export class JobPosition {
    id!: string;
    code!: number;
    status!: "ACTIVE" | "INACTIVE" | "DELETED";
    sharedAcrossBranches?: boolean;
    companyId?: string | null;
    title!: string;
    cboCode!: string;
    departmentId!: string;
    departmentName?: string;
    nature?: JobPositionNature;
    description?: string;
    responsibilities?: string;
    requirements?: string;
    /** Só no detalhe; nulo quando o cargo ainda não tem perfil. */
    behavioralProfile?: JobPositionBehavioralProfile | null;
    createdAt?: string;
    updatedAt?: string;
}

export class JobPositionCreateDto {
    title!: string;
    companyId?: string | null;
    cboCode?: string;
    departmentId?: string;
    nature?: JobPositionNature;
    description?: string;
    responsibilities?: string;
    requirements?: string;
    /** Nulo = não altera o perfil comportamental do cargo. */
    behavioralProfile?: JobPositionBehavioralTraits | null;
}
