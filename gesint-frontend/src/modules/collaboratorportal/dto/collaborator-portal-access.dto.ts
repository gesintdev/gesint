export type CollaboratorPortalAccessStatus = "NOT_ACTIVATED" | "ACTIVE" | "LOCKED";

/** Situação do acesso ao Portal do Colaborador, vista pelo RH no cadastro do colaborador. */
export class CollaboratorPortalAccess {
    status!: CollaboratorPortalAccessStatus;
    pinSetAt?: string | null;
    lastLoginAt?: string | null;
    lockedUntil?: string | null;
    activeSessions!: number;
    companyCode?: string | null;
    collaboratorCode?: string | null;
}
