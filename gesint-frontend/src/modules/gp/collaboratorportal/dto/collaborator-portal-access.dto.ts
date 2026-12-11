export type CollaboratorPortalAccessStatus = "NOT_ACTIVATED" | "ACTIVE" | "LOCKED";

/** Situação do acesso ao Gesint Ponto, vista pelo RH no cadastro do colaborador. */
export class CollaboratorPortalAccess {
    status!: CollaboratorPortalAccessStatus;
    pinSetAt?: string | null;
    lastLoginAt?: string | null;
    lockedUntil?: string | null;
    activeSessions!: number;
    companyCode?: string | null;
    collaboratorCode?: string | null;
}
