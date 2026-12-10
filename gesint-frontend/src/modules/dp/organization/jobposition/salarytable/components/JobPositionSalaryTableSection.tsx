"use client";

import { useQuery } from "@tanstack/react-query";
import { memo, useMemo, useState } from "react";

import { JOBPOSITION_CLIENT_MESSAGES } from "@/modules/dp/organization/jobposition/exceptions/jobposition.messages";
import { JobPositionSalaryTableFormModal } from "@/modules/dp/organization/jobposition/salarytable/components/JobPositionSalaryTableFormModal";
import { JobPositionSalaryTableHistoryModal } from "@/modules/dp/organization/jobposition/salarytable/components/JobPositionSalaryTableHistoryModal";
import type { JobPositionSalaryTableCreateDto } from "@/modules/dp/organization/jobposition/salarytable/dto/job-position-salary-table.dto";
import { jobPositionSalaryTableKeys } from "@/modules/dp/organization/jobposition/salarytable/job-position-salary-table.query";
import { JOB_POSITION_SALARY_LEVEL_LABELS } from "@/modules/dp/organization/jobposition/salarytable/lib/job-position-salary-level.options";
import { jobPositionSalaryTableService } from "@/modules/dp/organization/jobposition/salarytable/services/job-position-salary-table.service";
import { useHasPermission } from "@/shared/auth/permissions";
import { History, Plus } from "@/shared/components/icons";
import { Button } from "@/shared/components/ui/Button";
import { DataTable } from "@/shared/components/ui/DataTable";
import { FormSection } from "@/shared/components/ui/FormSection";
import { ExceptionCapture } from "@/shared/exceptions";
import { type TableColumnConfig, TableDataType } from "@/shared/types/table.types";

const COLUMNS: TableColumnConfig[] = [
    {
        id: "level",
        columnName: "Nível",
        fieldValue: "level",
        dataType: TableDataType.BADGE,
        badgeLabels: JOB_POSITION_SALARY_LEVEL_LABELS,
    },
    {
        id: "minSalary",
        columnName: "Mínimo",
        fieldValue: "minSalary",
        dataType: TableDataType.MONEY,
    },
    {
        id: "referenceSalary",
        columnName: "Referência",
        fieldValue: "referenceSalary",
        dataType: TableDataType.MONEY,
    },
    {
        id: "maxSalary",
        columnName: "Máximo",
        fieldValue: "maxSalary",
        dataType: TableDataType.MONEY,
    },
];

type JobPositionSalaryTableSectionProps = {
    jobPositionId?: string | null;
    /** Cadastro novo: tabela ainda não gravada, incluída no Salvar do cargo. */
    pendingTable?: JobPositionSalaryTableCreateDto | null;
    onPendingTableChange?: (_table: JobPositionSalaryTableCreateDto | null) => void;
};

/** memo: so depende do cargo; nao redesenha a cada tecla/arraste do formulario do cargo. */
export const JobPositionSalaryTableSection = memo(function JobPositionSalaryTableSection({
    jobPositionId,
    pendingTable,
    onPendingTableChange,
}: JobPositionSalaryTableSectionProps) {
    const isLocal = !jobPositionId && Boolean(onPendingTableChange);
    const canWrite = useHasPermission("jobposition:write");
    const [formOpen, setFormOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);

    const currentQuery = useQuery({
        queryKey: jobPositionSalaryTableKeys.current(jobPositionId ?? ""),
        queryFn: () => jobPositionSalaryTableService.findCurrentByJobPositionId(jobPositionId!),
        enabled: Boolean(jobPositionId),
    });

    const current = isLocal ? null : (currentQuery.data ?? null);
    const rows = useMemo(() => {
        if (isLocal) {
            return (pendingTable?.items ?? []).map((item) => ({
                level: item.level,
                minSalary: Number(item.minSalary),
                referenceSalary: Number(item.referenceSalary),
                maxSalary: Number(item.maxSalary),
            }));
        }
        return current?.items ?? [];
    }, [isLocal, pendingTable, current]);

    const openCreateOrNewVersion = () => {
        setFormOpen(true);
    };

    const headerActions = jobPositionId || isLocal ? (
        <>
            {jobPositionId ? (
                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    leftIcon={<History className="size-4" strokeWidth={2} />}
                    aria-label="Histórico de tabelas"
                    onClick={() => setHistoryOpen(true)}
                />
            ) : null}
            {canWrite ? (
                <Button
                    type="button"
                    size="sm"
                    leftIcon={<Plus className="size-4" strokeWidth={2} />}
                    aria-label={current || pendingTable ? "Nova versão da tabela" : "Nova tabela salarial"}
                    onClick={openCreateOrNewVersion}
                />
            ) : null}
        </>
    ) : null;

    return (
        <FormSection
            id="niveis-faixas"
            title="Níveis e faixas"
            disabled={!jobPositionId && !isLocal}
            headerActions={headerActions}
        >
            {!jobPositionId && !isLocal ? (
                <p className="text-sm text-base-content/55 sm:col-span-12">
                    Salve o cargo para cadastrar a tabela salarial.
                </p>
            ) : !isLocal && currentQuery.isLoading ? (
                <div className="grid gap-2 sm:col-span-12">
                    {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="skeleton-shimmer h-10 w-full" />
                    ))}
                </div>
            ) : !isLocal && currentQuery.isError ? (
                <p className="text-sm font-medium text-error sm:col-span-12">
                    {ExceptionCapture.displayMessage(
                        currentQuery.error,
                        JOBPOSITION_CLIENT_MESSAGES.SALARY_TABLE_LOAD_FAILED,
                    )}
                </p>
            ) : (
                <>
                    {current ? (
                        <p className="text-xs text-base-content/55 sm:col-span-12">
                            {current.name?.trim() || `Tabela v${current.versionNumber}`} · vigente desde{" "}
                            {current.validFrom}
                        </p>
                    ) : pendingTable ? (
                        <p className="text-xs text-base-content/55 sm:col-span-12">
                            {pendingTable.name?.trim() || "Tabela salarial"} · vigente desde {pendingTable.validFrom}.
                            Será gravada junto com o cargo.
                        </p>
                    ) : null}
                    <div className="min-w-0 sm:col-span-12">
                        <DataTable
                            data={rows}
                            columns={COLUMNS}
                            rowKey="level"
                            emptyMessage="Nenhuma tabela salarial vigente. Use + para cadastrar."
                            rowActivateOn="doubleclick"
                            onRowActivate={
                                canWrite && (current || pendingTable)
                                    ? () => {
                                          setFormOpen(true);
                                      }
                                    : undefined
                            }
                        />
                    </div>
                    <JobPositionSalaryTableFormModal
                        open={formOpen}
                        onClose={() => setFormOpen(false)}
                        jobPositionId={jobPositionId}
                        tableId={isLocal ? null : (current?.id ?? null)}
                        onLocalCommit={isLocal ? onPendingTableChange : undefined}
                        localDraft={isLocal ? pendingTable : null}
                        onSaved={() => {
                            void currentQuery.refetch();
                        }}
                    />
                    {jobPositionId ? (
                        <JobPositionSalaryTableHistoryModal
                            open={historyOpen}
                            onClose={() => setHistoryOpen(false)}
                            jobPositionId={jobPositionId}
                        />
                    ) : null}
                </>
            )}
        </FormSection>
    );
});
