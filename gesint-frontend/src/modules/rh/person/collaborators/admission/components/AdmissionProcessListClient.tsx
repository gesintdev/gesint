"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Eye } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { EntityImportLockNotice } from "@/modules/cfg/settings/dataimport/components/EntityImportLockNotice";
import { useEntityImportLock } from "@/modules/cfg/settings/dataimport/hooks/useEntityImportLock";
import { admissionprocessKeys } from "@/modules/rh/person/collaborators/admission/admission.query";
import { GenerateAdmissionAccessCodeButton } from "@/modules/rh/person/collaborators/admission/components/GenerateAdmissionAccessCodeButton";
import { AdmissionDetailModal } from "@/modules/rh/person/collaborators/admission/components/AdmissionDetailModal";
import { ADMISSION_TABLE_COLUMNS } from "@/modules/rh/person/collaborators/admission/config/admission-process.table-columns";
import type { AdmissionProcess } from "@/modules/rh/person/collaborators/admission/dto/admission-process.dto";
import { ADMISSION_CLIENT_MESSAGES } from "@/modules/rh/person/collaborators/admission/exceptions/admission-process.messages";
import { admissionprocessService } from "@/modules/rh/person/collaborators/admission/services/admission-process.service";
import { useCrudScreen } from "@/shared/components/crud/CrudScreen";
import { CrudTableActions } from "@/shared/components/crud/CrudTableActions";
import { TableActionButton } from "@/shared/components/crud/TableActionButton";
import { QueryPagedTablePanel } from "@/shared/components/data/DataPanel";
import { ExceptionCapture } from "@/shared/exceptions";
import { useBranchScopedQueryKey } from "@/shared/hooks/useBranchScopedQueryKey";
import { SystemAlert } from "@/shared/system-alert";

type AdmissionProfileFilter = "ACTIVE" | "IN_VACATION" | "ON_LEAVE" | "DISMISSED" | "ALL";

type AdmissionProfileTag = string;

type AdmissionListingRow = AdmissionProcess & { admissionTags: AdmissionProfileTag[] };

const PROFILE_FILTERS: Array<{ value: AdmissionProfileFilter; label: string }> = [
    { value: "ACTIVE", label: "Ativos" },
    { value: "IN_VACATION", label: "Férias" },
    { value: "ON_LEAVE", label: "Afastamento" },
    { value: "DISMISSED", label: "Desligado" },
    { value: "ALL", label: "Todos" },
];

function admissionTags(row: AdmissionProcess): AdmissionProfileTag[] {
    const tags: AdmissionProfileTag[] = [];
    if (row.collaboratorStatus === "INACTIVE") tags.push("DISMISSED");
    if (row.inVacation) tags.push("IN_VACATION");
    if (row.onLeaveActive) tags.push("ON_LEAVE");
    return tags;
}

function admissionRowClassName(row: AdmissionListingRow) {
    if (row.collaboratorStatus === "INACTIVE") {
        return "bg-error/10 hover:!bg-error/15 dark:bg-error/15 dark:hover:!bg-error/20";
    }
    if (row.onLeaveActive) {
        return "bg-warning/10 hover:!bg-warning/15 dark:bg-warning/15 dark:hover:!bg-warning/20";
    }
    if (row.inVacation) {
        return "bg-success/10 hover:!bg-success/15 dark:bg-success/15 dark:hover:!bg-success/20";
    }
    return undefined;
}

export function AdmissionProcessListClient() {
    const { startEdit } = useCrudScreen();
    const queryClient = useQueryClient();
    const { locked } = useEntityImportLock("ADMISSION");
    const [selected, setSelected] = useState<AdmissionProcess | null>(null);
    const [profileFilter, setProfileFilter] = useState<AdmissionProfileFilter>("ACTIVE");
    const listQueryKey = useBranchScopedQueryKey([...admissionprocessKeys.all, profileFilter]);
    const baseFilters = useMemo(() => {
        const next: Record<string, string[]> = {};
        if (profileFilter === "ACTIVE") next.profileStatus = ["ACTIVE"];
        if (profileFilter === "IN_VACATION") next.admissionTags = ["IN_VACATION"];
        if (profileFilter === "ON_LEAVE") next.admissionTags = ["ON_LEAVE"];
        if (profileFilter === "DISMISSED") next.admissionTags = ["DISMISSED"];
        return next;
    }, [profileFilter]);
    const deleteMutation = useMutation({
        mutationFn: (id: string) => admissionprocessService.remove(id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: admissionprocessKeys.all });
            toast.success("Admissão excluída");
        },
        onError: (err: unknown) =>
            ExceptionCapture.handle(err, { fallbackMessage: ADMISSION_CLIENT_MESSAGES.ADMISSION_LOAD_FAILED }),
    });
    const handleDelete = async (row: AdmissionProcess) => {
        if (!(await SystemAlert.confirmDelete())) return;
        deleteMutation.mutate(row.id);
    };

    if (locked) {
        return <EntityImportLockNotice entityLabel="admissões" />;
    }

    return (
        <>
            <div className="grid min-h-0 min-w-0 w-full flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-2">
                <div
                    className="flex flex-wrap items-center gap-2 px-1 pt-3"
                    role="radiogroup"
                    aria-label="Filtrar admissões"
                >
                    {PROFILE_FILTERS.map((filter) => (
                        <button
                            key={filter.value}
                            type="button"
                            role="radio"
                            aria-checked={profileFilter === filter.value}
                            onClick={() => setProfileFilter(filter.value)}
                            className={clsx(
                                "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                                profileFilter === filter.value
                                    ? "bg-primary/12 text-primary"
                                    : "bg-base-content/5 text-base-content/60 hover:bg-base-content/8",
                            )}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>
                <QueryPagedTablePanel<AdmissionListingRow>
                    queryKey={listQueryKey}
                    baseFilters={baseFilters}
                    paginationMode="load-more"
                    request={async (page, size, filters) => {
                        const result = await admissionprocessService.getPage(page, size, filters);
                        return {
                            ...result,
                            content: result.content.map((row) => ({ ...row, admissionTags: admissionTags(row) })),
                        };
                    }}
                    columns={ADMISSION_TABLE_COLUMNS}
                    rowKey="id"
                    emptyMessage="Nenhuma admissão cadastrada."
                    getRowClassName={admissionRowClassName}
                    onRowActivate={(row) => startEdit(row.id, row)}
                    renderActions={(row) => (
                        <>
                            {!row.collaboratorAccessCode ? (
                                <GenerateAdmissionAccessCodeButton
                                    admissionId={row.id}
                                    stopPropagation
                                    asTableAction
                                />
                            ) : null}
                            <TableActionButton
                                actionVariant="open"
                                aria-label="Visualizar detalhes da admissão"
                                title="Visualizar detalhes"
                                leftIcon={<Eye className="size-3.5" />}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    setSelected(row);
                                }}
                            />
                            <CrudTableActions
                                row={row}
                                onEdit={() => startEdit(row.id, row)}
                                onDelete={() => void handleDelete(row)}
                                deleteLoading={deleteMutation.isPending && deleteMutation.variables === row.id}
                            />
                        </>
                    )}
                />
            </div>
            <AdmissionDetailModal
                row={selected}
                open={Boolean(selected)}
                onClose={() => setSelected(null)}
            />
        </>
    );
}
