"use client";

import {useMemo} from "react";

import {CollaboratorAdmissionLinkButton} from "@/modules/gp/shared/components/CollaboratorAdmissionLinkButton";
import {collaboratorKeys} from "@/modules/rh/person/collaborators/people/collaborator.query";
import {COLLABORATOR_TABLE_COLUMNS} from "@/modules/rh/person/collaborators/people/config/people.table-columns";
import type {Collaborator} from "@/modules/rh/person/collaborators/people/dto/collaborator.dto";
import {collaboratorService} from "@/modules/rh/person/collaborators/people/services/collaborator.service";
import {SystemEnum} from "@/modules/root/enum/SystemEnum";
import {
    hasPermission,
    permissionsForSystem,
    useSessionPermissions,
    useSessionSystemPermissions,
} from "@/shared/auth/permissions";
import {useCrudScreen} from "@/shared/components/crud/CrudScreen";
import {CrudTableActions} from "@/shared/components/crud/CrudTableActions";
import {QueryPagedTablePanel} from "@/shared/components/data/DataPanel";
import {useOptionalActiveSystem} from "@/shared/context/ActiveSystemContext";

const ADMISSION_READ = "admission:read";

/** Sistema em que o botão abre a admissão: o atual, se for DP ou RH e houver permissão; senão o outro. */
function usePeopleAdmissionTarget(): SystemEnum.DP | SystemEnum.RH | null {
    const activeSystemCtx = useOptionalActiveSystem();
    const flatPermissions = useSessionPermissions();
    const systemPermissions = useSessionSystemPermissions();

    return useMemo(() => {
        const active = activeSystemCtx?.activeSystem;
        const preferred: Array<SystemEnum.DP | SystemEnum.RH> =
            active === SystemEnum.RH
                ? [SystemEnum.RH, SystemEnum.DP]
                : [SystemEnum.DP, SystemEnum.RH];
        const available = new Set((activeSystemCtx?.systems ?? []).map((system) => system.id));
        return (
            preferred.find(
                (system) =>
                    available.has(system) &&
                    hasPermission(
                        permissionsForSystem(flatPermissions, systemPermissions, system),
                        ADMISSION_READ,
                    ),
            ) ?? null
        );
    }, [activeSystemCtx, flatPermissions, systemPermissions]);
}

export function CollaboratorListClient() {
    const {startEdit} = useCrudScreen();
    const admissionTarget = usePeopleAdmissionTarget();

    return (
        <QueryPagedTablePanel<Collaborator>
            queryKey={collaboratorKeys.all}
            request={(page, size, filters) => collaboratorService.getPage(page, size, filters)}
            columns={COLLABORATOR_TABLE_COLUMNS}
            rowKey="id"
            emptyMessage="Nenhum colaborador cadastrado. Utilize Nova Admissão para incluir pessoas no sistema."
            onRowActivate={(row) => startEdit(row.id, row)}
            renderActions={(row) => (
                <>
                    {admissionTarget ? (
                        <CollaboratorAdmissionLinkButton
                            collaboratorId={row.id}
                            collaboratorName={row.fullName}
                            targetSystem={admissionTarget}
                            label="Admissão"
                        />
                    ) : null}
                    <CrudTableActions
                        row={row}
                        onEdit={() => startEdit(row.id, row)}
                        editAriaLabel="Editar cadastro"
                    />
                </>
            )}
        />
    );
}
