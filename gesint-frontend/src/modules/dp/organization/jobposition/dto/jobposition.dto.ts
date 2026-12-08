import type {
    JobPositionBehavioralProfile,
    JobPositionBehavioralTraits,
} from "@/modules/dp/organization/jobposition/behavioralprofile/dto/job-position-behavioral-profile.dto";
import type { JobPositionCompetencyCreateDto } from "@/modules/dp/organization/jobposition/competency/dto/job-position-competency.dto";
import type { JobPositionSalaryTableCreateDto } from "@/modules/dp/organization/jobposition/salarytable/dto/job-position-salary-table.dto";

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
    /**
     * Competências preenchidas no cadastro novo. Só vão no criar; a edição usa o endpoint da competência.
     */
    competencies?: JobPositionCompetencyCreateDto[];
    /** Tabela salarial preenchida no cadastro novo. Nulo = não enviar. */
    salaryTable?: JobPositionSalaryTableCreateDto | null;
}
