"use client";

import { useQuery } from "@tanstack/react-query";
import { memo, useMemo, useState } from "react";

import { DevelopmentPlanDomainService } from "@/modules/cfg/settings/developmentplan/services/development-plan-domain.service";
import { JobPositionCompetencyFormModal } from "@/modules/dp/organization/jobposition/competency/components/JobPositionCompetencyFormModal";
import type {
    JobPositionCompetency,
    JobPositionCompetencyCreateDto,
} from "@/modules/dp/organization/jobposition/competency/dto/job-position-competency.dto";
import { jobPositionCompetencyKeys } from "@/modules/dp/organization/jobposition/competency/job-position-competency.query";
import {
    buildExpectedLevelSelectItems,
    COMPETENCY_TYPE_LABELS,
    JOB_POSITION_COMPETENCY_USAGE_LABELS,
} from "@/modules/dp/organization/jobposition/competency/lib/job-position-competency.options";
import { jobPositionCompetencyService } from "@/modules/dp/organization/jobposition/competency/services/job-position-competency.service";
import { JOBPOSITION_CLIENT_MESSAGES } from "@/modules/dp/organization/jobposition/exceptions/jobposition.messages";
import { useHasPermission } from "@/shared/auth/permissions";
import { Plus } from "@/shared/components/icons";
import { Button } from "@/shared/components/ui/Button";
import { DataTable } from "@/shared/components/ui/DataTable";
import { FormSection } from "@/shared/components/ui/FormSection";
import { ExceptionCapture } from "@/shared/exceptions";
import { type TableColumnConfig, TableDataType } from "@/shared/types/table.types";

type CompetencyRow = JobPositionCompetency & { usedInLabel: string };

const proficiencyLevelService = new DevelopmentPlanDomainService("/api/v1/development/proficiency-levels");

function usageLabel(usedIn: JobPositionCompetency["usedIn"] | undefined) {
    return (usedIn ?? []).map((usage) => JOB_POSITION_COMPETENCY_USAGE_LABELS[usage] ?? usage).join(" · ");
}

type JobPositionCompetencySectionProps = {
    jobPositionId?: string | null;
    /** Cadastro novo: linhas ainda não gravadas, incluídas no Salvar do cargo. */
    pendingItems?: JobPositionCompetencyCreateDto[];
    onPendingItemsChange?: (_items: JobPositionCompetencyCreateDto[]) => void;
};

/** memo: so depende do cargo; nao redesenha a cada tecla/arraste do formulario do cargo. */
export const JobPositionCompetencySection = memo(function JobPositionCompetencySection({
    jobPositionId,
    pendingItems,
    onPendingItemsChange,
}: JobPositionCompetencySectionProps) {
    const isLocal = !jobPositionId && Boolean(onPendingItemsChange);
    const canWrite = useHasPermission("jobposition:write");
    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    const requirementsQuery = useQuery({
        queryKey: jobPositionCompetencyKeys.byJobPosition(jobPositionId ?? ""),
        queryFn: () => jobPositionCompetencyService.findByJobPositionId(jobPositionId!),
        enabled: Boolean(jobPositionId),
    });

    const proficiencyLevelsQuery = useQuery({
        queryKey: ["development-proficiency-levels", "job-position-competency-section"],
        queryFn: () => proficiencyLevelService.getAll({ status: "ACTIVE" }),
        staleTime: 60_000,
    });

    const expectedLevelLabels = useMemo(() => {
        const catalogByOrder: Partial<Record<number, { name?: string; description?: string }>> = {};
        for (const level of proficiencyLevelsQuery.data ?? []) {
            const order = level.levelOrder;
            if (order == null || order < 1 || order > 4) continue;
            catalogByOrder[order] = {
                name: level.name,
                description: level.description,
            };
        }
        return Object.fromEntries(
            buildExpectedLevelSelectItems(catalogByOrder).map((item) => [item.value, item.label]),
        );
    }, [proficiencyLevelsQuery.data]);

    const columns = useMemo<TableColumnConfig[]>(
        () => [
            {
                id: "competencyName",
                columnName: "Competência",
                fieldValue: "competencyName",
                dataType: TableDataType.TEXT,
            },
            {
                id: "competencyType",
                columnName: "Tipo",
                fieldValue: "competencyType",
                dataType: TableDataType.BADGE,
                badgeLabels: COMPETENCY_TYPE_LABELS,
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

    const rows = useMemo<CompetencyRow[]>(() => {
        if (isLocal) {
            return (pendingItems ?? []).map((row) => ({
                id: row.clientId ?? row.competencyId,
                code: 0,
                status: "ACTIVE" as const,
                jobPositionId: "",
                competencyId: row.competencyId,
                competencyName: row.competencyName,
                competencyType: row.competencyType,
                expectedLevel: row.expectedLevel,
                usedIn: row.usedIn ?? [],
                versionNumber: 1,
                validFrom: row.validFrom,
                usedInLabel: usageLabel(row.usedIn),
            }));
        }
        const all = requirementsQuery.data ?? [];
        return all
            .filter((row) => !row.validUntil)
            .map((row) => ({
                ...row,
                usedInLabel: usageLabel(row.usedIn),
            }));
    }, [isLocal, pendingItems, requirementsQuery.data]);

    const openCreate = () => {
        setEditingId(null);
        setModalOpen(true);
    };

    const openEdit = (row: CompetencyRow) => {
        setEditingId(row.id);
        setModalOpen(true);
    };

    /** Recebe a lista do modal (ou a linha editada): atualiza quem já está, acrescenta as novas. */
    const commitLocal = (dtos: JobPositionCompetencyCreateDto[]) => {
        let items = [...(pendingItems ?? [])];
        for (const dto of dtos) {
            const clientId = dto.clientId || crypto.randomUUID();
            const next = { ...dto, clientId };
            items = items.some((item) => item.clientId === clientId)
                ? items.map((item) => (item.clientId === clientId ? next : item))
                : [...items, next];
        }
        onPendingItemsChange?.(items);
    };

    const localDraft = isLocal ? (pendingItems ?? []).find((item) => item.clientId === editingId) ?? null : null;

    const headerActions =
        canWrite && (jobPositionId || isLocal) ? (
            <Button
                type="button"
                size="sm"
                leftIcon={<Plus className="size-4" strokeWidth={2} />}
                aria-label="Adicionar competência"
                onClick={openCreate}
            />
        ) : null;

    return (
        <FormSection
            id="competencias"
            title="Competências exigidas"
            disabled={!jobPositionId && !isLocal}
            headerActions={headerActions}
        >
            {!jobPositionId && !isLocal ? (
                <p className="text-sm text-base-content/55 sm:col-span-12">
                    Salve o cargo para vincular competências exigidas.
                </p>
            ) : !isLocal && requirementsQuery.isLoading ? (
                <div className="grid gap-2 sm:col-span-12">
                    {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="skeleton-shimmer h-10 w-full" />
                    ))}
                </div>
            ) : !isLocal && requirementsQuery.isError ? (
                <p className="text-sm font-medium text-error sm:col-span-12">
                    {ExceptionCapture.displayMessage(
                        requirementsQuery.error,
                        JOBPOSITION_CLIENT_MESSAGES.COMPETENCY_LOAD_FAILED,
                    )}
                </p>
            ) : (
                <>
                    <div className="min-w-0 sm:col-span-12">
                        <DataTable
                            data={rows}
                            columns={columns}
                            rowKey="id"
                            emptyMessage={
                                isLocal
                                    ? "Nenhuma competência incluída. Use + para adicionar."
                                    : "Nenhuma competência vinculada a este cargo."
                            }
                            rowActivateOn="doubleclick"
                            onRowActivate={canWrite ? openEdit : undefined}
                        />
                    </div>
                    <JobPositionCompetencyFormModal
                        open={modalOpen}
                        onClose={() => {
                            setModalOpen(false);
                            setEditingId(null);
                        }}
                        jobPositionId={jobPositionId}
                        requirementId={isLocal ? null : editingId}
                        onLocalCommit={isLocal ? commitLocal : undefined}
                        localDraft={localDraft}
                        takenCompetencyIds={rows.map((row) => row.competencyId)}
                        onSaved={() => {
                            void requirementsQuery.refetch();
                        }}
                    />
                </>
            )}
        </FormSection>
    );
});
