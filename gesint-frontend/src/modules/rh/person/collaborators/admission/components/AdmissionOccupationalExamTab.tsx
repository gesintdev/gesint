"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { OccupationalExamFormModal } from "@/modules/dp/occupational-exam/components/OccupationalExamFormModal";
import { OCCUPATIONAL_EXAM_TABLE_COLUMNS } from "@/modules/dp/occupational-exam/config/occupational-exam.table-columns";
import type { OccupationalExam } from "@/modules/dp/occupational-exam/dto/occupational-exam.dto";
import { OCCUPATIONAL_EXAM_CLIENT_MESSAGES } from "@/modules/dp/occupational-exam/exceptions/occupational-exam.messages";
import { occupationalExamKeys } from "@/modules/dp/occupational-exam/occupational-exam.query";
import { occupationalExamService } from "@/modules/dp/occupational-exam/services/occupational-exam.service";
import { admissionprocessKeys } from "@/modules/rh/person/collaborators/admission/admission.query";
import { ADMISSION_CLIENT_MESSAGES } from "@/modules/rh/person/collaborators/admission/exceptions/admission-process.messages";
import { admissionprocessService } from "@/modules/rh/person/collaborators/admission/services/admission-process.service";
import { useHasPermission } from "@/shared/auth/permissions";
import { useCrudScreen } from "@/shared/components/crud/CrudScreen";
import { TableActionButton } from "@/shared/components/crud/TableActionButton";
import { Plus, Stethoscope, Trash2 } from "@/shared/components/icons";
import { Button } from "@/shared/components/ui/Button";
import { DataTable } from "@/shared/components/ui/DataTable";
import { SkeletonStack } from "@/shared/components/ui/SkeletonStack";
import { ExceptionCapture } from "@/shared/exceptions";
import { SystemAlert } from "@/shared/system-alert";

const ADMISSION_EXAM_COLUMNS = OCCUPATIONAL_EXAM_TABLE_COLUMNS.filter(
    (column) => column.id !== "collaboratorName",
);

function EmptyAdmissionState() {
    return (
        <div className="flex min-h-70 items-center justify-center p-6">
            <div className="max-w-md rounded-xl border border-(--gesint-border-subtle) bg-base-100 px-5 py-6 text-center">
                <Stethoscope className="mx-auto size-8 text-primary/70" strokeWidth={1.9} />
                <h3 className="mt-3 text-sm font-semibold text-base-content">Selecione uma admissão</h3>
                <p className="mt-1 text-sm text-base-content/55">
                    Abra uma admissão para gerenciar os exames ocupacionais.
                </p>
            </div>
        </div>
    );
}

export function AdmissionOccupationalExamTab() {
    const { editingId } = useCrudScreen();
    const queryClient = useQueryClient();
    const canWrite = useHasPermission("occupationalexam:write");
    const canDelete = useHasPermission("occupationalexam:delete");
    const [modalOpen, setModalOpen] = useState(false);
    const [editingExamId, setEditingExamId] = useState<string | null>(null);

    // Mesma query key do FormClient / Férias / Afastamento — compartilha cache.
    // refetchOnMount: GET do backend religa colaborador se collaboratorId estiver nulo.
    const admissionQuery = useQuery({
        queryKey: admissionprocessKeys.detail(editingId ?? ""),
        queryFn: () => admissionprocessService.getById(editingId!),
        enabled: Boolean(editingId),
        refetchOnMount: "always",
    });

    const collaboratorId = admissionQuery.data?.collaboratorId;
    const jobPositionId = admissionQuery.data?.jobPositionId ?? "";

    const examsQuery = useQuery({
        queryKey: [...occupationalExamKeys.all, "admission", collaboratorId ?? ""],
        queryFn: () => occupationalExamService.findByCollaboratorId(collaboratorId!),
        enabled: Boolean(collaboratorId),
    });

    const rows = useMemo(() => examsQuery.data ?? [], [examsQuery.data]);

    const openCreate = () => {
        setEditingExamId(null);
        setModalOpen(true);
    };

    const openEdit = (row: OccupationalExam) => {
        setEditingExamId(row.id);
        setModalOpen(true);
    };

    const deleteMutation = useMutation({
        mutationFn: (id: string) => occupationalExamService.remove(id),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: occupationalExamKeys.all }),
                queryClient.invalidateQueries({ queryKey: admissionprocessKeys.all }),
            ]);
            toast.success("Exame ocupacional excluído");
        },
        onError: (err: unknown) =>
            ExceptionCapture.handle(err, {
                fallbackMessage: OCCUPATIONAL_EXAM_CLIENT_MESSAGES.DELETE_FAILED,
            }),
    });

    const handleDelete = async (row: OccupationalExam) => {
        if (row.lifecycleStatus === "ARQUIVADO") return;
        if (!(await SystemAlert.confirmDelete(
            "Excluir este exame? Sem outro ASO registrado, a admissão deixa de ficar aprovada.",
        ))) {
            return;
        }
        deleteMutation.mutate(row.id);
    };

    if (!editingId) {
        return <EmptyAdmissionState />;
    }

    if (admissionQuery.isLoading) {
        return (
            <SkeletonStack count={4} padded />
        );
    }

    if (admissionQuery.isError) {
        return (
            <div className="p-gesint">
                <p className="text-sm font-medium text-error">
                    {ExceptionCapture.displayMessage(
                        admissionQuery.error,
                        ADMISSION_CLIENT_MESSAGES.ADMISSION_LOAD_FAILED,
                    )}
                </p>
            </div>
        );
    }

    if (!collaboratorId) {
        return (
            <div className="flex min-h-70 items-center justify-center p-6">
                <div className="max-w-md rounded-xl border border-(--gesint-border-subtle) bg-base-100 px-5 py-6 text-center">
                    <Stethoscope className="mx-auto size-8 text-primary/70" strokeWidth={1.9} />
                    <h3 className="mt-3 text-sm font-semibold text-base-content">Dados incompletos</h3>
                    <p className="mt-1 text-sm text-base-content/55">
                        Salve o cadastro com nome, CPF e data de nascimento na aba Editar para liberar os
                        exames.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="crud-list-toolbar flex flex-wrap items-center justify-end gap-2 border-b px-4 py-1.5">
                <p className="me-auto text-xs text-base-content/50">
                    Exames desta admissão. Duplo clique para editar.
                </p>
                {canWrite ? (
                    <Button type="button" leftIcon={<Plus className="size-4" strokeWidth={2} />} onClick={openCreate}>
                        Novo exame
                    </Button>
                ) : null}
            </div>

            {examsQuery.isLoading ? (
                <SkeletonStack count={3} padded />
            ) : examsQuery.isError ? (
                <p className="p-5 text-sm font-medium text-error">
                    {ExceptionCapture.displayMessage(
                        examsQuery.error,
                        OCCUPATIONAL_EXAM_CLIENT_MESSAGES.LOAD_FAILED,
                    )}
                </p>
            ) : (
                <section className="m-2 overflow-hidden rounded-xl border border-(--gesint-border-subtle) bg-base-100">
                    <DataTable<OccupationalExam>
                        data={rows}
                        columns={ADMISSION_EXAM_COLUMNS}
                        rowKey="id"
                        emptyMessage="Nenhum exame cadastrado para este colaborador."
                        rowActivateOn="doubleclick"
                        onRowActivate={canWrite ? openEdit : undefined}
                        renderActions={
                            canDelete
                                ? (row) => (
                                      <TableActionButton
                                          actionVariant="delete"
                                          aria-label="Excluir"
                                          title={
                                              row.lifecycleStatus === "ARQUIVADO"
                                                  ? "Exame arquivado não pode ser excluído"
                                                  : "Excluir"
                                          }
                                          disabled={row.lifecycleStatus === "ARQUIVADO"}
                                          loading={
                                              deleteMutation.isPending && deleteMutation.variables === row.id
                                          }
                                          leftIcon={<Trash2 className="size-3.5" />}
                                          onClick={() => void handleDelete(row)}
                                      />
                                  )
                                : undefined
                        }
                    />
                </section>
            )}

            <OccupationalExamFormModal
                open={modalOpen}
                onClose={() => {
                    setModalOpen(false);
                    setEditingExamId(null);
                }}
                collaboratorId={collaboratorId}
                jobPositionId={jobPositionId}
                examId={editingExamId}
                onSaved={() => {
                    void examsQuery.refetch();
                }}
            />
        </div>
    );
}
