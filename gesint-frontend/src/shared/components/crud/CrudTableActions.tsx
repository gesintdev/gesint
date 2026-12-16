"use client";

import {
    deriveDeletePermission,
    deriveWritePermission,
    hasPermission,
    useSessionPermissions,
} from "@/shared/auth/permissions";
import {canWriteRoute} from "@/shared/auth/route-access";
import {useCrudScreenOptional} from "@/shared/components/crud/CrudScreen";
import {TableActionButton} from "@/shared/components/crud/TableActionButton";
import {Check, Eye, PauseCircle, Pencil, Trash2} from "@/shared/components/icons";
import {OpenInWorkspaceTabButton} from "@/shared/components/workspace/OpenInWorkspaceTabButton";
import {findRouteById} from "@/shared/workspace/workspace-routes";
import {useWorkspaceTabOptional} from "@/shared/workspace/WorkspaceTabContext";

type CrudStatus = "ACTIVE" | "INACTIVE" | "DELETED" | string;

type CrudTableActionsProps<T extends { id: string; status?: CrudStatus }> = {
    row: T;
    onEdit: (row: T) => void;
    onDelete?: (row: T) => void;
    onActivate?: (row: T) => void;
    onDeactivate?: (row: T) => void;
    deleteLoading?: boolean;
    /** Exibe o botão de exclusão desabilitado (ex.: regra de negócio). */
    deleteDisabled?: boolean;
    deleteDisabledTitle?: string;
    activateLoading?: boolean;
    deactivateLoading?: boolean;
    /** Rotulo do botao de reativar (ex.: "Reabrir vaga"). */
    activateLabel?: string;
    /** Rotulo do botao de inativar (ex.: "Encerrar vaga"). */
    deactivateLabel?: string;
    editAriaLabel?: string;
    showOpenTab?: boolean;
    writePermission?: string;
    deletePermission?: string;
};

export function CrudTableActions<T extends { id: string; status?: CrudStatus }>({
                                                                                    row,
                                                                                    onEdit,
                                                                                    onDelete,
                                                                                    onActivate,
                                                                                    onDeactivate,
                                                                                    deleteLoading,
                                                                                    deleteDisabled = false,
                                                                                    deleteDisabledTitle,
                                                                                    activateLoading,
                                                                                    deactivateLoading,
                                                                                    activateLabel = "Reativar",
                                                                                    deactivateLabel = "Inativar",
                                                                                    editAriaLabel = "Editar",
                                                                                    showOpenTab = true,
                                                                                    writePermission,
                                                                                    deletePermission,
                                                                                }: CrudTableActionsProps<T>) {
    const permissions = useSessionPermissions();
    const wsTab = useWorkspaceTabOptional();
    const route = wsTab ? findRouteById(wsTab.tab.routeId) : undefined;
    // Dentro de um CrudScreen vale a mesma regra do formulario (permissoes do sistema do rail).
    const crudReadOnly = useCrudScreenOptional()?.readOnly ?? false;
    const canEdit =
        !crudReadOnly &&
        canWriteRoute(route, permissions, writePermission ?? deriveWritePermission(route?.permission));
    const canDelete =
        !crudReadOnly &&
        canWriteRoute(route, permissions) &&
        hasPermission(permissions, deletePermission ?? deriveDeletePermission(route?.permission));

    return (
        <>
            {showOpenTab ? <OpenInWorkspaceTabButton row={row}/> : null}
            {canEdit ? (
                <TableActionButton
                    actionVariant="edit"
                    aria-label={editAriaLabel}
                    leftIcon={<Pencil className="size-3.5"/>}
                    onClick={(e) => {
                        e.stopPropagation();
                        onEdit(row);
                    }}
                />
            ) : (
                // So consulta: abre o mesmo cadastro, com tudo desativado.
                <TableActionButton
                    actionVariant="open"
                    aria-label="Visualizar"
                    title="Visualizar"
                    leftIcon={<Eye className="size-3.5"/>}
                    onClick={(e) => {
                        e.stopPropagation();
                        onEdit(row);
                    }}
                />
            )}
            {canEdit && row.status === "INACTIVE" && onActivate ? (
                <TableActionButton
                    actionVariant="open"
                    aria-label={activateLabel}
                    title={activateLabel}
                    leftIcon={<Check className="size-3.5"/>}
                    loading={activateLoading}
                    onClick={(e) => {
                        e.stopPropagation();
                        onActivate(row);
                    }}
                />
            ) : null}
            {canEdit && row.status === "ACTIVE" && onDeactivate ? (
                <TableActionButton
                    actionVariant="open"
                    aria-label={deactivateLabel}
                    title={deactivateLabel}
                    leftIcon={<PauseCircle className="size-3.5"/>}
                    loading={deactivateLoading}
                    onClick={(e) => {
                        e.stopPropagation();
                        onDeactivate(row);
                    }}
                />
            ) : null}
            {onDelete && canDelete ? (
                <TableActionButton
                    actionVariant="delete"
                    aria-label="Excluir"
                    title={deleteDisabled ? deleteDisabledTitle : undefined}
                    leftIcon={<Trash2 className="size-3.5"/>}
                    loading={deleteLoading}
                    disabled={deleteDisabled}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (deleteDisabled) return;
                        onDelete(row);
                    }}
                />
            ) : null}
        </>
    );
}
