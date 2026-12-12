"use client";

import { useCallback, useEffect, useState } from "react";

import { collaboratorService } from "@/modules/rh/person/collaborators/people/services/collaborator.service";
import { X } from "@/shared/components/icons";
import { useFormReadOnly } from "@/shared/components/ui/FormReadOnly";
import { InputAutocomplete } from "@/shared/components/ui/input/index";
import type { SelectItem } from "@/shared/components/ui/input/select-item.types";

const AUTOCOMPLETE_PAGE_SIZE = 6;
/** Páginas seguidas que a busca pula quando todas as pessoas delas já foram escolhidas. */
const MAX_EMPTY_PAGE_SKIPS = 10;

type SelectedCollaborator = {
    id: string;
    label: string;
};

type CollaboratorMultiPickerFieldProps = {
    label?: string;
    hint?: string;
    /** Texto do campo vazio. */
    placeholder?: string;
    selectedIds: string[];
    onChange: (ids: string[]) => void;
    /**
     * Fonte própria das opções (value = id do colaborador). Sem ela, a lista é a de
     * colaboradores com admissão concluída. Memoize a função: ela recarrega a lista quando muda.
     */
    loadCandidates?: () => Promise<SelectItem[]>;
    error?: string;
    wrapperClassName?: string;
};

function foldText(value: string): string {
    return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function CollaboratorMultiPickerField({
    label = "Responsáveis",
    hint = "Somente colaboradores com admissão concluída",
    placeholder = "Pesquisar",
    selectedIds,
    onChange,
    loadCandidates,
    error,
    wrapperClassName,
}: CollaboratorMultiPickerFieldProps) {
    const [selected, setSelected] = useState<SelectedCollaborator[]>([]);
    const [loadingLabels, setLoadingLabels] = useState(false);
    const [candidates, setCandidates] = useState<SelectItem[] | null>(null);
    const readOnly = useFormReadOnly();

    useEffect(() => {
        if (!loadCandidates) {
            setCandidates(null);
            return;
        }
        let cancelled = false;
        void loadCandidates()
            .then((items) => {
                if (!cancelled) setCandidates(items);
            })
            .catch(() => {
                if (!cancelled) setCandidates([]);
            });
        return () => {
            cancelled = true;
        };
    }, [loadCandidates]);

    useEffect(() => {
        const ids = selectedIds.filter(Boolean);
        if (ids.length === 0) {
            setSelected([]);
            return;
        }
        let cancelled = false;
        setLoadingLabels(true);
        const resolveLabels = async (): Promise<SelectedCollaborator[]> => {
            const known = new Map<string, string>();
            if (candidates) {
                candidates.forEach((item) => known.set(item.value, item.label));
            } else {
                const admitted = await collaboratorService.getAdmitted();
                admitted.forEach((item) => known.set(item.id, item.fullName));
            }
            // Quem já estava gravado e saiu da lista (ex.: usuário inativado) continua com nome.
            const missing = ids.filter((id) => !known.has(id));
            const fetched = await Promise.all(
                missing.map((id) =>
                    collaboratorService
                        .getById(id)
                        .then((collaborator) => [id, collaborator.fullName] as const)
                        .catch(() => null),
                ),
            );
            fetched.forEach((entry) => {
                if (entry) known.set(entry[0], entry[1]);
            });
            return ids
                .map((id) => (known.has(id) ? { id, label: known.get(id)! } : null))
                .filter((item): item is SelectedCollaborator => item != null);
        };
        void resolveLabels()
            .then((next) => {
                if (!cancelled) setSelected(next);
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
    }, [selectedIds, candidates]);

    const onSearch = useCallback(
        async (query: string, page: number) => {
            const selectedSet = new Set(selectedIds);
            if (loadCandidates) {
                const folded = foldText(query);
                const matches = (candidates ?? []).filter(
                    (item) =>
                        !selectedSet.has(item.value) &&
                        (!folded ||
                            foldText(item.label).includes(folded) ||
                            foldText(item.description ?? "").includes(folded)),
                );
                const start = page * AUTOCOMPLETE_PAGE_SIZE;
                return {
                    items: matches.slice(start, start + AUTOCOMPLETE_PAGE_SIZE),
                    page,
                    hasMore: start + AUTOCOMPLETE_PAGE_SIZE < matches.length,
                };
            }
            // Quem já foi escolhido sai da lista; se a página inteira já estava escolhida, segue para a
            // próxima, senão a busca mostraria "Nenhum resultado" com mais gente disponível.
            let current = page;
            for (let attempt = 0; attempt < MAX_EMPTY_PAGE_SKIPS; attempt++) {
                const result = await collaboratorService.searchForAutocomplete(query, current);
                const items = result.items.filter((item) => !selectedSet.has(item.value));
                if (items.length > 0 || !result.hasMore) {
                    return {...result, items, page: current};
                }
                current += 1;
            }
            return {items: [], page: current, hasMore: true};
        },
        [selectedIds, loadCandidates, candidates],
    );
    const addCollaborator = (collaboratorId: string) => {
        if (!collaboratorId || selectedIds.includes(collaboratorId)) return;
        onChange([...selectedIds, collaboratorId]);
    };
    const removeCollaborator = (collaboratorId: string) => {
        onChange(selectedIds.filter((id) => id !== collaboratorId));
    };

    // Valores escolhidos dentro do próprio campo, antes da busca: um controle só (padrão do InputMultiValue).
    const chips = loadingLabels ? (
        <span className="inline-block skeleton-shimmer h-[1.375rem] w-32 rounded-(--gesint-radius-badge)" aria-hidden />
    ) : (
        selected.map((item) => (
            <span key={item.id} className="gesint-value-chip">
                <span className="gesint-value-chip__label">{item.label}</span>
                {readOnly ? null : (
                    <button
                        type="button"
                        className="gesint-value-chip__remove"
                        aria-label={`Remover ${item.label}`}
                        onClick={() => removeCollaborator(item.id)}
                    >
                        <X className="size-3" strokeWidth={2} />
                    </button>
                )}
            </span>
        ))
    );

    return (
        <InputAutocomplete
            label={label}
            hint={hint}
            value=""
            selectedLabel=""
            onValueChange={(value) => {
                if (value) addCollaborator(value);
            }}
            onSearch={onSearch}
            placeholder={selected.length > 0 ? "Adicionar..." : placeholder}
            error={error}
            wrapperClassName={wrapperClassName}
            leadingContent={chips}
            onBackspaceEmpty={
                readOnly || selected.length === 0
                    ? undefined
                    : () => removeCollaborator(selected[selected.length - 1]!.id)
            }
        />
    );
}
