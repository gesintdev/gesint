"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useId, useMemo, useState } from "react";
import { toast } from "sonner";

import { JOBPOSITION_CLIENT_MESSAGES } from "@/modules/dp/organization/jobposition/exceptions/jobposition.messages";
import type {
    JobPositionSalaryLevel,
    JobPositionSalaryTableCreateDto,
    JobPositionSalaryTableItemFormDto,
} from "@/modules/dp/organization/jobposition/salarytable/dto/job-position-salary-table.dto";
import { jobPositionSalaryTableKeys } from "@/modules/dp/organization/jobposition/salarytable/job-position-salary-table.query";
import {
    JOB_POSITION_SALARY_LEVEL_ITEMS,
    JOB_POSITION_SALARY_LEVEL_LABELS,
} from "@/modules/dp/organization/jobposition/salarytable/lib/job-position-salary-level.options";
import {
    emptyJobPositionSalaryTableForm,
    emptySalaryTableItem,
    jobPositionSalaryTableToApiPayload,
    jobPositionSalaryTableToFormDto,
    nextAvailableSalaryLevel,
} from "@/modules/dp/organization/jobposition/salarytable/lib/job-position-salary-table.mapper";
import { jobPositionSalaryTableService } from "@/modules/dp/organization/jobposition/salarytable/services/job-position-salary-table.service";
import { useFormDirtyByComparison } from "@/shared/components/crud/useFormDirtyByComparison";
import { Button } from "@/shared/components/ui/Button";
import { InputCurrency, InputDate, InputSelect, InputString } from "@/shared/components/ui/input/index";
import { Modal } from "@/shared/components/ui/Modal";
import { ExceptionCapture } from "@/shared/exceptions";
import { SystemAlert } from "@/shared/system-alert";

type JobPositionSalaryTableFormModalProps = {
    open: boolean;
    onClose: () => void;
    jobPositionId?: string | null;
    tableId?: string | null;
    onSaved?: () => void;
    /** Cadastro novo: a tabela fica no formulário do cargo e grava no Salvar. */
    onLocalCommit?: (_dto: JobPositionSalaryTableCreateDto) => void;
    localDraft?: JobPositionSalaryTableCreateDto | null;
};

export function JobPositionSalaryTableFormModal({
    open,
    onClose,
    jobPositionId,
    tableId,
    onSaved,
    onLocalCommit,
    localDraft,
}: JobPositionSalaryTableFormModalProps) {
    const formId = useId();
    const queryClient = useQueryClient();
    const isLocal = Boolean(onLocalCommit);
    const isEditing = !isLocal && Boolean(tableId);
    const positionId = jobPositionId ?? "";
    const [form, setForm] = useState<JobPositionSalaryTableCreateDto>(() =>
        emptyJobPositionSalaryTableForm(positionId),
    );
    const [baseline, setBaseline] = useState<JobPositionSalaryTableCreateDto | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [versionNumber, setVersionNumber] = useState<number | undefined>();

    const detailQuery = useQuery({
        queryKey: jobPositionSalaryTableKeys.detail(tableId ?? ""),
        queryFn: () => jobPositionSalaryTableService.getById(tableId!),
        enabled: open && isEditing && Boolean(tableId) && !isLocal,
    });

    useEffect(() => {
        if (!open) return;
        if (isLocal) {
            const next = localDraft
                ? { ...localDraft, items: localDraft.items.map((item) => ({ ...item })) }
                : emptyJobPositionSalaryTableForm(positionId);
            setForm(next);
            setBaseline(next);
            setVersionNumber(undefined);
            setError(null);
            return;
        }
        if (isEditing) {
            if (detailQuery.data) {
                const next = jobPositionSalaryTableToFormDto(detailQuery.data);
                next.jobPositionId = positionId;
                next.validFrom = new Date().toISOString().slice(0, 10);
                setForm(next);
                setBaseline(next);
                setVersionNumber(detailQuery.data.versionNumber);
                setError(null);
            }
            return;
        }
        const next = emptyJobPositionSalaryTableForm(positionId);
        setForm(next);
        setBaseline(next);
        setVersionNumber(undefined);
        setError(null);
    }, [open, isLocal, isEditing, detailQuery.data, positionId, localDraft]);

    const isDirty = useFormDirtyByComparison(form, baseline);
    const canAddLevel = nextAvailableSalaryLevel(form.items) != null;

    const saveMutation = useMutation({
        mutationFn: async (dto: JobPositionSalaryTableCreateDto) => {
            const payload = jobPositionSalaryTableToApiPayload({ ...dto, jobPositionId: positionId });
            if (isEditing && tableId) return jobPositionSalaryTableService.update(tableId, payload as never);
            return jobPositionSalaryTableService.create(payload as never);
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: jobPositionSalaryTableKeys.all });
            toast.success(isEditing ? "Nova versão da tabela salarial criada" : "Tabela salarial cadastrada");
            onSaved?.();
            onClose();
        },
        onError: (err: unknown) => {
            const ex = ExceptionCapture.handle(err, {
                fallbackMessage: JOBPOSITION_CLIENT_MESSAGES.SALARY_TABLE_SAVE_FAILED,
            });
            setError(ex.displayMessage);
        },
    });

    const levelOptionsFor = useCallback(
        (currentLevel: JobPositionSalaryLevel) => {
            const usedElsewhere = new Set(
                form.items.filter((item) => item.level !== currentLevel).map((item) => item.level),
            );
            return JOB_POSITION_SALARY_LEVEL_ITEMS.filter((item) => !usedElsewhere.has(item.value as JobPositionSalaryLevel));
        },
        [form.items],
    );

    const updateItem = useCallback(
        (index: number, field: keyof JobPositionSalaryTableItemFormDto, value: string) => {
            setForm((prev) => ({
                ...prev,
                items: prev.items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
            }));
        },
        [],
    );

    const addItem = () => {
        const level = nextAvailableSalaryLevel(form.items);
        if (!level) return;
        setForm((prev) => ({
            ...prev,
            items: [...prev.items, emptySalaryTableItem(level)],
        }));
    };

    const removeItem = (index: number) => {
        setForm((prev) => ({
            ...prev,
            items: prev.items.length <= 1 ? prev.items : prev.items.filter((_, i) => i !== index),
        }));
    };

    const requestClose = async () => {
        if (isDirty) {
            const confirmed = await SystemAlert.confirm({
                title: "Alterações não salvas",
                message: "Os dados não salvos serão perdidos. Deseja continuar?",
                confirmLabel: "Continuar",
                cancelLabel: "Cancelar",
                variant: "warning",
            });
            if (!confirmed) return;
        }
        onClose();
    };

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setError(null);
        if (!isLocal && !positionId) {
            setError("Salve o cargo antes de cadastrar a tabela salarial.");
            return;
        }
        if (!form.validFrom) {
            setError("Informe a data de início da vigência.");
            return;
        }
        if (form.items.length === 0) {
            setError("Inclua ao menos um nível na tabela.");
            return;
        }
        const levels = new Set<string>();
        for (const item of form.items) {
            if (!item.level) {
                setError("Selecione o nível de cada faixa.");
                return;
            }
            if (levels.has(item.level)) {
                setError(`Nível ${JOB_POSITION_SALARY_LEVEL_LABELS[item.level]} duplicado.`);
                return;
            }
            levels.add(item.level);
            if (!item.minSalary || !item.referenceSalary || !item.maxSalary) {
                setError(
                    `Preencha mínimo, referência e máximo do nível ${JOB_POSITION_SALARY_LEVEL_LABELS[item.level]}.`,
                );
                return;
            }
            const min = Number(item.minSalary);
            const reference = Number(item.referenceSalary);
            const max = Number(item.maxSalary);
            if (!(min <= reference && reference <= max)) {
                setError(
                    `Nível ${JOB_POSITION_SALARY_LEVEL_LABELS[item.level]}: mínimo ≤ referência ≤ máximo.`,
                );
                return;
            }
        }
        if (isLocal) {
            onLocalCommit?.(form);
            onClose();
            return;
        }
        saveMutation.mutate(form);
    };

    const subtitle = useMemo(() => {
        if (isEditing) {
            return `Versão atual v${versionNumber ?? "—"}. Salvar cria uma nova tabela vigente.`;
        }
        return "Vigência na tabela; cadastre um ou mais níveis (I, II, III).";
    }, [isEditing, versionNumber]);

    return (
        <Modal
            open={open}
            onClose={() => void requestClose()}
            title={isEditing ? "Nova versão da tabela salarial" : localDraft ? "Tabela salarial" : "Nova tabela salarial"}
            subtitle={subtitle}
            layoutClassName="max-h-[90vh] w-[min(44rem,92vw)] max-w-[min(44rem,92vw)]"
            footer={
                <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={() => void requestClose()}>
                        Cancelar
                    </Button>
                    <Button type="submit" form={formId} loading={saveMutation.isPending}>
                        {isEditing ? "Criar nova versão" : localDraft ? "Atualizar" : "Cadastrar"}
                    </Button>
                </div>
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
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                                    <InputString
                                        label="Nome da tabela"
                                        value={form.name ?? ""}
                                        onValueChange={(v) => setForm((prev) => ({ ...prev, name: v }))}
                                        placeholder="Ex.: 2026-A"
                                        wrapperClassName="sm:col-span-6"
                                    />
                                    <InputDate
                                        label="Vigente de"
                                        value={form.validFrom}
                                        onValueChange={(v) => setForm((prev) => ({ ...prev, validFrom: v }))}
                                        required
                                        wrapperClassName="sm:col-span-6"
                                    />
                                    {form.items.map((item, index) => (
                                        <div
                                            key={`${item.level}-${index}`}
                                            className="grid grid-cols-1 gap-3 rounded-lg border border-base-content/8 p-3 sm:col-span-12 sm:grid-cols-12"
                                        >
                                            <InputSelect
                                                label="Nível"
                                                value={item.level}
                                                items={levelOptionsFor(item.level)}
                                                onValueChange={(v) =>
                                                    updateItem(index, "level", v as JobPositionSalaryLevel)
                                                }
                                                required
                                                wrapperClassName="sm:col-span-2"
                                            />
                                            <InputCurrency
                                                label="Mínimo"
                                                value={item.minSalary}
                                                onValueChange={(v) => updateItem(index, "minSalary", v)}
                                                emitAsDecimal
                                                required
                                                wrapperClassName="sm:col-span-3"
                                            />
                                            <InputCurrency
                                                label="Referência"
                                                value={item.referenceSalary}
                                                onValueChange={(v) => updateItem(index, "referenceSalary", v)}
                                                emitAsDecimal
                                                required
                                                wrapperClassName="sm:col-span-3"
                                            />
                                            <InputCurrency
                                                label="Máximo"
                                                value={item.maxSalary}
                                                onValueChange={(v) => updateItem(index, "maxSalary", v)}
                                                emitAsDecimal
                                                required
                                                wrapperClassName="sm:col-span-3"
                                            />
                                            <div className="flex items-end sm:col-span-1">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    leftIcon={<Trash2 className="size-4" strokeWidth={2} />}
                                                    aria-label={`Remover nível ${JOB_POSITION_SALARY_LEVEL_LABELS[item.level]}`}
                                                    disabled={form.items.length <= 1}
                                                    onClick={() => removeItem(index)}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                    {canAddLevel ? (
                                        <div className="sm:col-span-12">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                leftIcon={<Plus className="size-4" strokeWidth={2} />}
                                                onClick={addItem}
                                            >
                                                Adicionar nível
                                            </Button>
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
