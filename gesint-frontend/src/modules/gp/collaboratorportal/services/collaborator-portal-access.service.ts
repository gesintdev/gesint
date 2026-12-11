import type { CollaboratorPortalAccess } from "@/modules/gp/collaboratorportal/dto/collaborator-portal-access.dto";
import { apiFetch } from "@/shared/lib/api.client";

const basePath = (collaboratorId: string) => `/api/v1/collaborators/${collaboratorId}/portal-access`;

export const collaboratorPortalAccessService = {
    get(collaboratorId: string): Promise<CollaboratorPortalAccess> {
        return apiFetch<CollaboratorPortalAccess>(basePath(collaboratorId));
    },
    /** Apaga o PIN e desconecta os aparelhos; o colaborador refaz o primeiro acesso. */
    reset(collaboratorId: string): Promise<CollaboratorPortalAccess> {
        return apiFetch<CollaboratorPortalAccess>(`${basePath(collaboratorId)}/reset`, { method: "POST" });
    },
};
