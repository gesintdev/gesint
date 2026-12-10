"use client";

import clsx from "clsx";

import type {DataScope} from "@/modules/cfg/settings/actingprofile/dto/acting-profile.dto";
import {DATA_SCOPE_OPTIONS} from "@/modules/cfg/settings/actingprofile/services/acting-profile.service";
import {DepartmentPickerField} from "@/modules/dp/organization/department/components/DepartmentPickerField";

type ActingProfileScopeFieldsProps = {
    dataScope: DataScope;
    scopeRef: string | null | undefined;
    onDataScopeChange: (value: DataScope) => void;
    onScopeRefChange: (value: string | null) => void;
    disabled?: boolean;
    showPreview?: boolean;
    profileName?: string;
    branchName?: string;
    systemLabel?: string;
    /** Evita conflito de name entre listagem e formulario montados juntos. */
    radioGroupName?: string;
};

export function ActingProfileScopeFields({
    dataScope,
    scopeRef,
    onDataScopeChange,
    onScopeRefChange,
    disabled,
    showPreview = true,
    profileName,
    branchName,
    systemLabel,
    radioGroupName = "acting-profile-data-scope",
}: ActingProfileScopeFieldsProps) {
    const scopeTitle =
        profileName && branchName && systemLabel
            ? `Abrangência do perfil "${profileName}" na ${branchName} · ${systemLabel}`
            : "Abrangência";

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-gesint overflow-y-auto">
            <div>
                <h3 className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                    {scopeTitle}
                </h3>
                <p className="mt-0.5 text-[11px] text-base-content/45">
                    O mesmo perfil serve para todos; só a abrangência muda por vínculo.
                </p>
            </div>

            <div
                className={clsx("gesint-option-list", disabled && "gesint-disabled-surface")}
                role="radiogroup"
                aria-label="Abrangência"
                aria-disabled={disabled || undefined}
            >
                {DATA_SCOPE_OPTIONS.map((option) => {
                    const active = dataScope === option.value;
                    return (
                        <label
                            key={option.value}
                            className={clsx(
                                "gesint-option-list__item",
                                active && "gesint-option-list__item--active",
                                disabled && "gesint-option-list__item--disabled",
                            )}
                        >
                            <input
                                type="radio"
                                className="radio radio-primary radio-xs shrink-0"
                                name={radioGroupName}
                                checked={active}
                                disabled={disabled}
                                onChange={() => {
                                    onDataScopeChange(option.value);
                                    if (option.value !== "DEPARTMENT") {
                                        onScopeRefChange(null);
                                    }
                                }}
                            />
                            <span className="min-w-0 flex-1">
                                <span className="gesint-option-list__label">{option.label}</span>
                                <span className="gesint-option-list__hint">{option.hint}</span>
                            </span>
                        </label>
                    );
                })}

                {dataScope === "DEPARTMENT" ? (
                    <div className="gesint-option-list__extra">
                        <DepartmentPickerField
                            label="Departamento"
                            required
                            disabled={disabled}
                            value={scopeRef ?? ""}
                            onValueChange={(id) => onScopeRefChange(id || null)}
                            hint="Obrigatório quando a abrangência for Departamento."
                        />
                    </div>
                ) : null}

                {dataScope === "TEAM" ? (
                    <p className="gesint-option-list__extra gesint-option-list__hint">
                        Equipe = colaboradores cujo gestor é o usuário vinculado ao perfil.
                    </p>
                ) : null}
            </div>

            {showPreview ? (
                <div className="rounded-(--radius-gesint-card) border border-primary/20 bg-primary/5 p-gesint text-[12px] text-base-content/75">
                    <strong className="font-semibold text-primary">Prévia:</strong> a restrição será
                    aplicada quando o perfil for vinculado a um usuário. A contagem de colaboradores
                    por equipe fica disponível após o cadastro de gestor no colaborador.
                </div>
            ) : null}
        </div>
    );
}
