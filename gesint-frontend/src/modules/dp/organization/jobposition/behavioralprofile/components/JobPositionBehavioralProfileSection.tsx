"use client";

import { memo, useMemo } from "react";

import type {
    JobPositionBehavioralTraitKey,
    JobPositionBehavioralTraits,
} from "@/modules/dp/organization/jobposition/behavioralprofile/dto/job-position-behavioral-profile.dto";
import { JOB_POSITION_BEHAVIORAL_TRAITS } from "@/modules/dp/organization/jobposition/behavioralprofile/lib/job-position-behavioral-profile.options";
import { FormSection } from "@/shared/components/ui/FormSection";
import { InputRange } from "@/shared/components/ui/input";

type JobPositionBehavioralProfileSectionProps = {
    value: JobPositionBehavioralTraits;
    /** Precisa ser estável (useCallback) para o arraste redesenhar só a escala mexida. */
    onTraitChange: (_key: JobPositionBehavioralTraitKey, _value: number) => void;
    disabled?: boolean;
};

/**
 * Perfil comportamental requerido do cargo: uma escala de 0 a 100 por traço. Faz parte do formulário
 * do cargo e é salvo junto, pelo botão Salvar do cadastro.
 */
export const JobPositionBehavioralProfileSection = memo(function JobPositionBehavioralProfileSection({
    value,
    onTraitChange,
    disabled = false,
}: JobPositionBehavioralProfileSectionProps) {
    // Um handler fixo por traço: InputRange (memo) das escalas paradas não redesenha durante o arraste.
    const handlers = useMemo(
        () =>
            Object.fromEntries(
                JOB_POSITION_BEHAVIORAL_TRAITS.map(({ key }) => [key, (next: number) => onTraitChange(key, next)]),
            ) as Record<JobPositionBehavioralTraitKey, (_value: number) => void>,
        [onTraitChange],
    );

    return (
        <FormSection
            id="perfil-comportamental"
            title="Perfil comportamental requerido"
            description="Definição das características comportamentais desejadas para o exercício do cargo."
            disabled={disabled}
        >
            <div className="gesint-range-list min-w-0 sm:col-span-12">
                {JOB_POSITION_BEHAVIORAL_TRAITS.map((trait) => (
                    <InputRange
                        key={trait.key}
                        label={trait.label}
                        minLabel={trait.minLabel}
                        maxLabel={trait.maxLabel}
                        value={value[trait.key]}
                        disabled={disabled}
                        onValueChange={handlers[trait.key]}
                    />
                ))}
            </div>
        </FormSection>
    );
});
