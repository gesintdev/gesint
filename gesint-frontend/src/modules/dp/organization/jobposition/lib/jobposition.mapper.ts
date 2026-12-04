import {
    emptyBehavioralTraits,
    pickBehavioralTraits,
    sameBehavioralTraits,
} from "@/modules/dp/organization/jobposition/behavioralprofile/lib/job-position-behavioral-profile.options";
import type { JobPosition, JobPositionCreateDto } from "@/modules/dp/organization/jobposition/dto/jobposition.dto";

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
});

/**
 * Payload do salvamento. O perfil comportamental só vai quando o cargo já tem perfil ou quando o
 * usuário mexeu em algum traço; assim salvar um cargo não cria perfil neutro sem querer.
 */
export function jobpositionFormToRequest(
    form: JobPositionCreateDto,
    hasBehavioralProfile: boolean,
): JobPositionCreateDto {
    const traits = form.behavioralProfile ?? null;
    const touched = traits != null && !sameBehavioralTraits(traits, emptyBehavioralTraits());
    return {
        ...form,
        behavioralProfile: hasBehavioralProfile || touched ? traits : null,
    };
}
