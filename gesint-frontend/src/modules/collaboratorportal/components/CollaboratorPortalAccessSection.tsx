"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { collaboratorPortalKeys } from "@/modules/collaboratorportal/collaborator-portal.query";
import type {
    CollaboratorPortalAccess,
    CollaboratorPortalAccessStatus,
} from "@/modules/collaboratorportal/dto/collaborator-portal-access.dto";
import { collaboratorPortalAccessService } from "@/modules/collaboratorportal/services/collaborator-portal-access.service";
import { RotateCcw } from "@/shared/components/icons";
import { Button } from "@/shared/components/ui/Button";
import { CopyButton } from "@/shared/components/ui/CopyButton";
import { DetailField } from "@/shared/components/ui/DetailField";
import { FormSection } from "@/shared/components/ui/FormSection";
import { LineContainer } from "@/shared/components/ui/line-container/LineContainer";
import { SkeletonStack } from "@/shared/components/ui/SkeletonStack";
import { ExceptionCapture } from "@/shared/exceptions";
import { useBranchScopedDetailQuery } from "@/shared/hooks/useBranchScopedDetailQuery";
import { formatCellValue } from "@/shared/lib/table/format-cell-value";
import { SystemAlert } from "@/shared/system-alert";
import { TableDataType } from "@/shared/types/table.types";

const STATUS_BADGE: Record<CollaboratorPortalAccessStatus, { label: string; tone: string }> = {
    NOT_ACTIVATED: { label: "Aguardando primeiro acesso", tone: "gesint-badge--warning" },
    ACTIVE: { label: "Ativo", tone: "gesint-badge--success" },
    LOCKED: { label: "Bloqueado", tone: "gesint-badge--error" },
};

function formatDateTime(value?: string | null): string | null {
    return value ? formatCellValue(value, TableDataType.DATETIME) : null;
}

function statusDetail(access: CollaboratorPortalAccess): string | null {
    if (access.status === "LOCKED") {
        const until = formatDateTime(access.lockedUntil);
        return until ? `Por erros de PIN, até ${until}` : null;
    }
    if (access.status === "ACTIVE") {
        const since = formatDateTime(access.pinSetAt);
        return since ? `PIN definido em ${since}` : null;
    }
    return "Entregue o código da empresa e o código do colaborador.";
}

/**
 * Acesso ao Portal do Colaborador (www.gesint.com.br/colaborador) no cadastro do colaborador:
 * códigos para o RH entregar, situação do acesso e "Redefinir acesso" para quem esqueceu o PIN.
 */
export function CollaboratorPortalAccessSection({ collaboratorId }: { collaboratorId: string }) {
    const queryClient = useQueryClient();
    const accessKey = collaboratorPortalKeys.access(collaboratorId);
    const accessQuery = useBranchScopedDetailQuery(accessKey, () => collaboratorPortalAccessService.get(collaboratorId));

    const resetMutation = useMutation({
        mutationFn: () => collaboratorPortalAccessService.reset(collaboratorId),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: accessKey });
            toast.success("Acesso redefinido. O colaborador já pode fazer o primeiro acesso de novo.");
        },
        onError: (err: unknown) => {
            const ex = ExceptionCapture.handle(err, { fallbackMessage: "Não foi possível redefinir o acesso." });
            toast.error(ex.displayMessage);
        },
    });

    const handleReset = async () => {
        const confirmed = await SystemAlert.warning.confirm({
            title: "Redefinir acesso ao Portal do Colaborador",
            message:
                "O PIN atual será apagado e todos os aparelhos conectados serão desconectados. O colaborador vai precisar fazer o primeiro acesso de novo, com o código do colaborador e a data de nascimento. Deseja continuar?",
            confirmLabel: "Redefinir acesso",
            cancelLabel: "Cancelar",
        });
        if (confirmed) resetMutation.mutate();
    };

    return (
        <FormSection id="collaborator-portal" title="Portal do Colaborador">
            {accessQuery.isLoading ? (
                <div className="sm:col-span-12">
                    <SkeletonStack count={2} />
                </div>
            ) : accessQuery.isError || !accessQuery.data ? (
                <p className="text-sm text-base-content/55 sm:col-span-12">
                    {ExceptionCapture.displayMessage(
                        accessQuery.error,
                        "Não foi possível carregar o acesso ao Portal do Colaborador.",
                    )}
                </p>
            ) : (
                <CollaboratorPortalAccessDetails
                    access={accessQuery.data}
                    resetting={resetMutation.isPending}
                    onReset={() => void handleReset()}
                />
            )}
        </FormSection>
    );
}

function CollaboratorPortalAccessDetails({
    access,
    resetting,
    onReset,
}: {
    access: CollaboratorPortalAccess;
    resetting: boolean;
    onReset: () => void;
}) {
    const badge = STATUS_BADGE[access.status];
    const companyCode = access.companyCode?.trim() || null;
    const collaboratorCode = access.collaboratorCode?.trim() || null;

    return (
        <>
            <DetailField label="Situação" className="sm:col-span-6">
                <div className="mt-0.5 flex flex-wrap items-center gap-gesint">
                    <span className={`gesint-badge ${badge.tone}`}>{badge.label}</span>
                    {statusDetail(access) ? (
                        <span className="text-sm text-base-content/65">{statusDetail(access)}</span>
                    ) : null}
                </div>
            </DetailField>
            <DetailField
                label="Último acesso"
                value={formatDateTime(access.lastLoginAt)}
                className="sm:col-span-3"
            />
            <DetailField
                label="Aparelhos conectados"
                value={String(access.activeSessions)}
                className="sm:col-span-3"
            />
            <DetailField
                label="Código da empresa"
                value={companyCode}
                className="sm:col-span-6"
                action={companyCode ? <CopyButton value={companyCode} label="código da empresa" /> : null}
            />
            <DetailField
                label="Código do colaborador"
                value={collaboratorCode}
                className="sm:col-span-6"
                action={
                    collaboratorCode ? <CopyButton value={collaboratorCode} label="código do colaborador" /> : null
                }
            />
            <LineContainer className="sm:col-span-12">
                <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<RotateCcw aria-hidden />}
                    loading={resetting}
                    disabled={access.status === "NOT_ACTIVATED"}
                    onClick={onReset}
                >
                    Redefinir acesso
                </Button>
            </LineContainer>
        </>
    );
}
