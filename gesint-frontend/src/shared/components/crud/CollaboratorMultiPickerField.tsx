"use client";

import clsx from "clsx";
import { useCallback, useEffect, useState } from "react";

import { collaboratorService } from "@/modules/rh/person/collaborators/people/services/collaborator.service";
import { X } from "@/shared/components/icons";
import { useFormReadOnly } from "@/shared/components/ui/FormReadOnly";
import { InputAutocomplete } from "@/shared/components/ui/input/index";

type SelectedCollaborator = {
    id: string;
    label: string;
};

type CollaboratorMultiPickerFieldProps = {
    label?: string;
    hint?: string;
    selectedIds: string[];
    onChange: (ids: string[]) => void;
    error?: string;
    wrapperClassName?: string;
};

export function CollaboratorMultiPickerField({
    label = "Responsáveis",
    hint = "Somente colaboradores com admissão concluída",
    selectedIds,
    onChange,
    error,
    wrapperClassName,
}: CollaboratorMultiPickerFieldProps) {
    const [selected, setSelected] = useState<SelectedCollaborator[]>([]);
    const [loadingLabels, setLoadingLabels] = useState(false);
    const readOnly = useFormReadOnly();

    useEffect(() => {
        const ids = selectedIds.filter(Boolean);
        if (ids.length === 0) {
            setSelected([]);
            return;
        }
        let cancelled = false;
        setLoadingLabels(true);
        void collaboratorService
            .getAdmitted()
            .then((collaborators) => {
                if (cancelled) return;
                const next = ids
                    .map((id) => {
                        const collaborator = collaborators.find((item) => item.id === id);
                        return collaborator ? { id, label: collaborator.fullName } : null;
                    })
                    .filter((item): item is SelectedCollaborator => item != null);
                setSelected(next);
            })
            .catch(() => {
                if (!cancelled) setSelected([]);
            })
            .finally(() => {
                if (!cancelled) setLoadingLabels(false);
            });
        return () => {
            cancelled = true;
        };
    }, [selectedIds]);

    const onSearch = useCallback(
        async (query: string, page: number) => {
            const result = await collaboratorService.searchForAutocomplete(query, page);
            const selectedSet = new Set(selectedIds);
            return {
                ...result,
                items: result.items.filter((item) => !selectedSet.has(item.value)),
            };
        },
        [selectedIds],
    );
    const addCollaborator = (collaboratorId: string) => {
        if (!collaboratorId || selectedIds.includes(collaboratorId)) return;
        onChange([...selectedIds, collaboratorId]);
    };
    const removeCollaborator = (collaboratorId: string) => {
        onChange(selectedIds.filter((id) => id !== collaboratorId));
    };

    return (
        <div className={clsx("grid gap-(--gesint-field-gap-y)", wrapperClassName)}>
            <InputAutocomplete
                label={label}
                hint={hint}
                value=""
                selectedLabel=""
                onValueChange={(value) => {
                    if (value) addCollaborator(value);
                }}
                onSearch={onSearch}
                placeholder="Pesquisar"
                error={error}
            />
            {loadingLabels ? (
                <div className="skeleton-shimmer h-[1.375rem] w-40 rounded-(--gesint-radius-badge)" />
            ) : selected.length > 0 ? (
                <ul className="gesint-value-chip-list">
                    {selected.map((item) => (
                        <li key={item.id} className="gesint-value-chip">
                            <span className="gesint-value-chip__label">{item.label}</span>
                            <button
                                type="button"
                                disabled={readOnly}
                                hidden={readOnly}
                                className="gesint-value-chip__remove"
                                aria-label={`Remover ${item.label}`}
                                onClick={() => removeCollaborator(item.id)}
                            >
                                <X className="size-3" strokeWidth={2} />
                            </button>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="gesint-hint mt-0">Nenhum responsável selecionado.</p>
            )}
        </div>
    );
}
