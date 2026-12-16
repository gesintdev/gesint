"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { type FormEvent, useCallback, useEffect, useId, useMemo, useState } from "react";
import { toast } from "sonner";

import { DevelopmentPlanDomainService } from "@/modules/cfg/settings/developmentplan/services/development-plan-domain.service";
import type {
    JobPositionCompetencyCreateDto,
    JobPositionCompetencyExpectedLevel,
    JobPositionCompetencyUsage,
} from "@/modules/dp/organization/jobposition/competency/dto/job-position-competency.dto";
import { jobPositionCompetencyKeys } from "@/modules/dp/organization/jobposition/competency/job-position-competency.query";
import {
    emptyJobPositionCompetencyForm,
    jobPositionCompetencyToApiPayload,
    jobPositionCompetencyToFormDto,
} from "@/modules/dp/organization/jobposition/competency/lib/job-position-competency.mapper";
import {
    buildExpectedLevelSelectItems,
    COMPETENCY_TYPE_LABELS,
    competencyTypeFromSubtitle,
    JOB_POSITION_COMPETENCY_USAGE_ITEMS,
    JOB_POSITION_COMPETENCY_USAGE_LABELS,
} from "@/modules/dp/organization/jobposition/competency/lib/job-position-competency.options";
import { jobPositionCompetencyService } from "@/modules/dp/organization/jobposition/competency/services/job-position-competency.service";
import { JOBPOSITION_CLIENT_MESSAGES } from "@/modules/dp/organization/jobposition/exceptions/jobposition.messages";
import { developmentPlanDomainOptionsService } from "@/modules/rh/person/developmentplan/services/development-plan-domain-options.service";
import { useFormDirtyByComparison } from "@/shared/components/crud/useFormDirtyByComparison";
import { Plus, Trash2 } from "@/shared/components/icons";
import { Button } from "@/shared/components/ui/Button";
import { DataTable } from "@/shared/components/ui/DataTable";
import {
    InputAutocomplete,
    InputCheckbox,
    InputDate,
    InputSelect,
} from "@/shared/components/ui/input/index";
import type { SelectItem } from "@/shared/components/ui/input/select-item.types";
import { LineContainer } from "@/shared/components/ui/line-container/LineContainer";
import { Modal } from "@/shared/components/ui/Modal";
import { ExceptionCapture } from "@/shared/exceptions";
import { type TableColumnConfig, TableDataType } from "@/shared/types/table.types";
import {confirmDiscardChanges} from "@/shared/workspace/dirty-tab-guard";

const COMPETENCY_OPTIONS = {
    endpoint: "/api/v1/development/competencies",
    labelField: "name" as const,
    descriptionField: "type" as const,
};

const proficiencyLevelService = new DevelopmentPlanDomainService("/api/v1/development/proficiency-levels");

type JobPositionCompetencyFormModalProps = {
    open: boolean;
    onClose: () => void;
    jobPositionId?: string | null;
    requirementId?: string | null;
    onSaved?: () => void;
    /** Cadastro novo: as competências ficam no formulário do cargo e gravam no Salvar. */
    onLocalCommit?: (_items: JobPositionCompetencyCreateDto[]) => void;
    localDraft?: JobPositionCompetencyCreateDto | null;
    /** Competências já no cargo (ou no cadastro novo), para não repetir o catálogo. */
    takenCompetencyIds?: string[];
};

export function JobPositionCompetencyFormModal({
    open,
    onClose,
    jobPositionId,
    requirementId,
    onSaved,
    onLocalCommit,
    localDraft,
    takenCompetencyIds,
}: JobPositionCompetencyFormModalProps) {
    const formId = useId();
    const queryClient = useQueryClient();
    const isLocal = Boolean(onLocalCommit);
    const isEditing = !isLocal && Boolean(requirementId);
    const positionId = jobPositionId ?? "";
    /** Adicionar (não editar): vai montando uma lista no modal e o Cadastrar leva todas de uma vez. */
    const isBatch = !isEditing && !localDraft;
    const [form, setForm] = useState<JobPositionCompetencyCreateDto>(() =>
        emptyJobPositionCompetencyForm(positionId),
    );
    const [baseline, setBaseline] = useState<JobPositionCompetencyCreateDto | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [versionNumber, setVersionNumber] = useState<number | undefined>();
    const [batch, setBatch] = useState<JobPositionCompetencyCreateDto[]>([]);

    const detailQuery = useQuery({
        queryKey: jobPositionCompetencyKeys.detail(requirementId ?? ""),
        queryFn: () => jobPositionCompetencyService.getById(requirementId!),
        enabled: open && isEditing && Boolean(requirementId) && !isLocal,
    });

    const proficiencyLevelsQuery = useQuery({
        queryKey: ["development-proficiency-levels", "job-position-competency-modal"],
        queryFn: () => proficiencyLevelService.getAll({ status: "ACTIVE" }),
        enabled: open,
        staleTime: 60_000,
    });

    const expectedLevelItems = useMemo(() => {
        const catalogByOrder: Partial<Record<number, { name?: string; description?: string }>> = {};
        for (const level of proficiencyLevelsQuery.data ?? []) {
            const order = level.levelOrder;
            if (order == null || order < 1 || order > 4) continue;
            catalogByOrder[order] = {
                name: level.name,
                description: level.description,
            };
        }
        return buildExpectedLevelSelectItems(catalogByOrder);
    }, [proficiencyLevelsQuery.data]);

    useEffect(() => {
        if (!open) return;
        setBatch([]);
        if (isLocal) {
            const next = localDraft
                ? { ...localDraft, usedIn: [...(localDraft.usedIn ?? [])] }
                : emptyJobPositionCompetencyForm(positionId);
            setForm(next);
            setBaseline(next);
            setVersionNumber(undefined);
            setError(null);
            return;
        }
        if (isEditing) {
            if (detailQuery.data) {
                const next = jobPositionCompetencyToFormDto(detailQuery.data);
                next.jobPositionId = positionId;
                setForm(next);
                setBaseline(next);
                setVersionNumber(detailQuery.data.versionNumber);
                setError(null);
            }
            return;
        }
        const next = emptyJobPositionCompetencyForm(positionId);
        setForm(next);
        setBaseline(next);
        setVersionNumber(undefined);
        setError(null);
    }, [open, isLocal, isEditing, detailQuery.data, positionId, localDraft]);

    const isDirty = useFormDirtyByComparison(form, baseline) || batch.length > 0;

    const expectedLevelLabels = useMemo(
        () => Object.fromEntries(expectedLevelItems.map((item) => [item.value, item.label])),
        [expectedLevelItems],
    );

    /** Campos obrigatórios e competência repetida (no cargo ou na lista do modal). */
    const validateItem = (
        item: JobPositionCompetencyCreateDto,
        pending: JobPositionCompetencyCreateDto[],
    ): string | null => {
        if (!item.competencyId) return "Selecione a competência do catálogo.";
        if (!item.expectedLevel) return "Selecione o nível esperado.";
        if (!item.validFrom) return "Informe a data de início da vigência.";
        const taken = new Set(takenCompetencyIds ?? []);
        // Editando: a competência original da linha não conta como repetida.
        if (!isBatch && baseline?.competencyId) taken.delete(baseline.competencyId);
        if (taken.has(item.competencyId)) return "Esta competência já está no cargo.";
        if (pending.some((other) => other.competencyId === item.competencyId)) {
            return "Esta competência já está na lista.";
        }
        return null;
    };

    const addToBatch = () => {
        setError(null);
        const itemError = validateItem(form, batch);
        if (itemError) {
            setError(itemError);
            return;
        }
        setBatch((prev) => [...prev, { ...form, usedIn: [...form.usedIn], clientId: crypto.randomUUID() }]);
        // Nível, vigência e uso ficam: costumam se repetir entre as competências do mesmo cargo.
        setForm((prev) => ({ ...prev, competencyId: "", competencyName: "", competencyType: undefined }));
    };

    const removeFromBatch = (clientId?: string) => {
        setBatch((prev) => prev.filter((item) => item.clientId !== clientId));
    };

    const saveMutation = useMutation({
        mutationFn: async (items: JobPositionCompetencyCreateDto[]) => {
            if (isEditing && requirementId) {
                const payload = jobPositionCompetencyToApiPayload({ ...items[0], jobPositionId: positionId });
                await jobPositionCompetencyService.update(requirementId, payload as never);
                return 1;
            }
            // Uma por vez: a que gravou sai da lista, então um erro no meio deixa só as que faltam.
            for (const item of items) {
                const payload = jobPositionCompetencyToApiPayload({ ...item, jobPositionId: positionId });
                await jobPositionCompetencyService.create(payload as never);
                setBatch((prev) => prev.filter((other) => other.clientId !== item.clientId));
            }
            return items.length;
        },
        onSuccess: async (count) => {
            await queryClient.invalidateQueries({ queryKey: jobPositionCompetencyKeys.all });
            if (requirementId) {
                await queryClient.invalidateQueries({
                    queryKey: jobPositionCompetencyKeys.detail(requirementId),
                });
            }
            toast.success(
                isEditing
                    ? "Nova versão da competência criada"
                    : count > 1
                      ? `${count} competências vinculadas`
                      : "Competência vinculada",
            );
            onSaved?.();
            onClose();
        },
        onError: async (err: unknown) => {
            // Parte da lista pode ter gravado: a tabela do cargo precisa mostrar essas.
            await queryClient.invalidateQueries({ queryKey: jobPositionCompetencyKeys.all });
            onSaved?.();
            const ex = ExceptionCapture.handle(err, {
                fallbackMessage: JOBPOSITION_CLIENT_MESSAGES.COMPETENCY_SAVE_FAILED,
            });
            setError(ex.displayMessage);
        },
    });

    const update = useCallback(
        <K extends keyof JobPositionCompetencyCreateDto>(
            field: K,
            value: JobPositionCompetencyCreateDto[K],
        ) => {
            setForm((prev) => ({ ...prev, [field]: value }));
        },
        [],
    );

    const toggleUsage = (value: JobPositionCompetencyUsage, checked: boolean) => {
        setForm((prev) => {
            const current = new Set(prev.usedIn);
            if (checked) current.add(value);
            else current.delete(value);
            return { ...prev, usedIn: [...current] };
        });
    };

    const searchCompetencies = useCallback(async (query: string, page: number) => {
        const result = await developmentPlanDomainOptionsService.search(COMPETENCY_OPTIONS, query, page);
        return {
            ...result,
            items: result.items.map((item) => ({
                ...item,
                description: item.description
                    ? (COMPETENCY_TYPE_LABELS[item.description] ?? item.description)
                    : undefined,
            })),
        };
    }, []);

    const requestClose = async () => {
        if (isDirty && !(await confirmDiscardChanges())) return;
        onClose();
    };

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setError(null);
        if (!isLocal && !positionId) {
            setError("Salve o cargo antes de vincular competências.");
            return;
        }
        let items: JobPositionCompetencyCreateDto[];
        if (isBatch) {
            items = [...batch];
            // Competência escolhida e ainda não incluída também vai: não se perde por esquecer o "Incluir".
            if (form.competencyId) {
                const itemError = validateItem(form, batch);
                if (itemError) {
                    setError(itemError);
                    return;
                }
                items.push({ ...form, usedIn: [...form.usedIn], clientId: crypto.randomUUID() });
            }
            if (items.length === 0) {
                setError("Inclua ao menos uma competência na lista.");
                return;
            }
        } else {
            const itemError = validateItem(form, []);
            if (itemError) {
                setError(itemError);
                return;
            }
            items = [form];
        }
        if (isLocal) {
            onLocalCommit?.(items);
            onClose();
            return;
        }
        if (isBatch) setBatch(items);
        saveMutation.mutate(items);
    };

    const batchColumns = useMemo<TableColumnConfig[]>(
        () => [
            {
                id: "competencyName",
                columnName: "Competência",
                fieldValue: "competencyName",
                dataType: TableDataType.TEXT,
            },
            {
                id: "expectedLevel",
                columnName: "Nível esperado",
                fieldValue: "expectedLevel",
                dataType: TableDataType.BADGE,
                badgeLabels: expectedLevelLabels,
            },
            {
                id: "usedInLabel",
                columnName: "Usada em",
                fieldValue: "usedInLabel",
                dataType: TableDataType.TEXT,
                className: "hidden md:table-cell",
                headerClassName: "hidden md:table-cell",
            },
            {
                id: "validFrom",
                columnName: "Vigente de",
                fieldValue: "validFrom",
                dataType: TableDataType.DATE,
            },
        ],
        [expectedLevelLabels],
    );

    const batchRows = useMemo(
        () =>
            batch.map((item) => ({
                ...item,
                id: item.clientId ?? item.competencyId,
                usedInLabel: item.usedIn
                    .map((usage) => JOB_POSITION_COMPETENCY_USAGE_LABELS[usage] ?? usage)
                    .join(" · "),
            })),
        [batch],
    );

    const submitLabel = isEditing
        ? "Criar nova versão"
        : localDraft
          ? "Atualizar"
          : batch.length > 0
            ? `Cadastrar (${batch.length + (validateItem(form, batch) === null ? 1 : 0)})`
            : "Cadastrar";

    return (
        <Modal
            open={open}
            onClose={() => void requestClose()}
            title={isEditing || localDraft ? "Editar competência exigida" : "Adicionar competência"}
            subtitle={
                isEditing
                    ? `Versão atual v${versionNumber ?? "—"}. Salvar cria uma nova versão.`
                    : "Vinda do catálogo. O nível esperado orienta seleção, experiência e desempenho."
            }
            layoutClassName="max-h-[90vh] w-[min(48rem,92vw)] max-w-[min(48rem,92vw)]"
            footer={
                <LineContainer>
                    <Button type="button" variant="ghost" onClick={() => void requestClose()}>
                        Cancelar
                    </Button>
                    <Button type="submit" form={formId} loading={saveMutation.isPending}>
                        {submitLabel}
                    </Button>
                </LineContainer>
            }
        >
            <form id={formId} onSubmit={handleSubmit}>
                    {isEditing && detailQuery.isLoading ? (
                                <div className="grid gap-2">
                                    {Array.from({ length: 4 }).map((_, i) => (
                                        <div key={i} className="skeleton-shimmer h-10 w-full" />
                                    ))}
                                </div>
                            ) : (
                                <div className="gesint-form-body grid grid-cols-1 gap-4 sm:grid-cols-12">
                                    <InputAutocomplete
                                        label="Competência"
                                        value={form.competencyId}
                                        selectedLabel={form.competencyName ?? ""}
                                        onSearch={searchCompetencies}
                                        onValueChange={(v, selected?: SelectItem) => {
                                            setError(null);
                                            update("competencyId", v);
                                            update("competencyName", selected?.label ?? "");
                                            update("competencyType", competencyTypeFromSubtitle(selected?.description));
                                        }}
                                        required
                                        wrapperClassName="sm:col-span-5"
                                    />
                                    <InputSelect
                                        label="Nível esperado"
                                        items={expectedLevelItems}
                                        value={form.expectedLevel}
                                        onValueChange={(v) =>
                                            update(
                                                "expectedLevel",
                                                (v || "LEVEL_2") as JobPositionCompetencyExpectedLevel,
                                            )
                                        }
                                        required
                                        wrapItems
                                        wrapperClassName="sm:col-span-4"
                                    />
                                    <InputDate
                                        label="Vigente de"
                                        value={form.validFrom}
                                        onValueChange={(v) => update("validFrom", v)}
                                        required
                                        wrapperClassName="sm:col-span-3"
                                    />
                                    <div className="sm:col-span-12">
                                        <div className="mb-3 flex items-center justify-between gap-3">
                                            <h4 className="text-sm font-semibold text-base-content">Usada em</h4>
                                            <span className="text-xs text-base-content/55">
                                                {form.usedIn.length} selecionado(s)
                                            </span>
                                        </div>
                                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                            {JOB_POSITION_COMPETENCY_USAGE_ITEMS.map((item) => {
                                                const checked = form.usedIn.includes(item.value);
                                                return (
                                                    <InputCheckbox
                                                        key={item.value}
                                                        size="xs"
                                                        checked={checked}
                                                        onCheckedChange={(next) =>
                                                            toggleUsage(item.value, next)
                                                        }
                                                        label={item.label}
                                                        className={clsx(
                                                            "min-h-9 rounded-lg border px-3 py-2 transition-colors",
                                                            checked
                                                                ? "border-primary/35 bg-primary/8 text-primary"
                                                                : "border-base-300/50 bg-base-200/20 text-base-content/85 hover:bg-base-200/40",
                                                        )}
                                                        labelClassName={clsx(
                                                            "text-sm",
                                                            checked
                                                                ? "font-medium text-primary"
                                                                : "text-base-content/75",
                                                        )}
                                                    />
                                                );
                                            })}
                                        </div>
                                    </div>
                                    {isBatch ? (
                                        <div className="flex justify-end sm:col-span-12">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                size="sm"
                                                leftIcon={<Plus className="size-4" strokeWidth={2} />}
                                                onClick={addToBatch}
                                            >
                                                Incluir na lista
                                            </Button>
                                        </div>
                                    ) : null}
                                    {isBatch ? (
                                        <div className="min-w-0 sm:col-span-12">
                                            <div className="mb-3 flex items-center justify-between gap-3">
                                                <h4 className="text-sm font-semibold text-base-content">
                                                    Competências a cadastrar
                                                </h4>
                                                <span className="text-xs text-base-content/55">
                                                    {batch.length} na lista
                                                </span>
                                            </div>
                                            <DataTable
                                                data={batchRows}
                                                columns={batchColumns}
                                                rowKey="id"
                                                compact
                                                emptyMessage="Escolha a competência e use Incluir na lista. Repita para incluir outras."
                                                renderActions={(row) => (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="xs"
                                                        leftIcon={<Trash2 className="size-4" />}
                                                        aria-label={`Tirar ${row.competencyName ?? "competência"} da lista`}
                                                        title="Tirar da lista"
                                                        onClick={() => removeFromBatch(row.clientId)}
                                                        disabled={saveMutation.isPending}
                                                    />
                                                )}
                                            />
                                        </div>
                                    ) : null}
                                    {error ? (
                                        <p className="text-sm font-medium text-error sm:col-span-12">{error}</p>
                                    ) : null}
                                </div>
                            )}
                </form>
        </Modal>
    );
}
