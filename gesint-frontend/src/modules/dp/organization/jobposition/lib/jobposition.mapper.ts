import {
    emptyBehavioralTraits,
    pickBehavioralTraits,
    sameBehavioralTraits,
} from "@/modules/dp/organization/jobposition/behavioralprofile/lib/job-position-behavioral-profile.options";
import { jobPositionCompetencyToApiPayload } from "@/modules/dp/organization/jobposition/competency/lib/job-position-competency.mapper";
import type { JobPosition, JobPositionCreateDto } from "@/modules/dp/organization/jobposition/dto/jobposition.dto";
import { jobPositionSalaryTableToApiPayload } from "@/modules/dp/organization/jobposition/salarytable/lib/job-position-salary-table.mapper";

export function jobpositionToFormDto(entity: JobPosition): JobPositionCreateDto {
    return {
        title: entity.title ?? "",
        cboCode: entity.cboCode ?? "",
        departmentId: entity.departmentId ?? "",
        nature: entity.nature ?? undefined,
        companyId: entity.companyId ?? null,
        description: entity.description ?? "",
        responsibilities: entity.responsibilities ?? "",
        requirements: entity.requirements ?? "",
        behavioralProfile: entity.behavioralProfile
            ? pickBehavioralTraits(entity.behavioralProfile)
            : emptyBehavioralTraits(),
    };
}

export const emptyJobPositionForm = (defaultCompanyId?: string | null): JobPositionCreateDto => ({
    title: "",
    companyId: defaultCompanyId ?? null,
    cboCode: "",
    departmentId: "",
    nature: undefined,
    description: "",
    responsibilities: "",
    requirements: "",
    behavioralProfile: emptyBehavioralTraits(),
    competencies: [],
    salaryTable: null,
});

/**
 * Payload do salvamento. O perfil comportamental só vai quando o cargo já tem perfil ou quando o
 * usuário mexeu em algum traço; assim salvar um cargo não cria perfil neutro sem querer.
 */
export function jobpositionFormToRequest(
    form: JobPositionCreateDto,
    hasBehavioralProfile: boolean,
    includeChildren = false,
): JobPositionCreateDto {
    const traits = form.behavioralProfile ?? null;
    const touched = traits != null && !sameBehavioralTraits(traits, emptyBehavioralTraits());
    const { competencies, salaryTable, ...rest } = form;
    return {
        ...rest,
        behavioralProfile: hasBehavioralProfile || touched ? traits : null,
        competencies: includeChildren
            ? (competencies ?? []).map((item) => jobPositionCompetencyToApiPayload(item))
            : undefined,
        salaryTable:
            includeChildren && salaryTable
                ? (jobPositionSalaryTableToApiPayload(salaryTable) as unknown as JobPositionCreateDto["salaryTable"])
                : undefined,
    };
}
