import type {SystemScope} from "@/modules/cfg/settings/lib/access-menu-catalog";

export type {SystemScope};

export type ActingProfileStatus = "ACTIVE" | "INACTIVE" | "DELETED";

export type DataScope = "ALL" | "DEPARTMENT" | "TEAM" | "ASSIGNED" | "SELF";

export type ActingProfile = {
    id: string;
    code?: number;
    name: string;
    description?: string | null;
    system: SystemScope;
    dataScope: DataScope;
    scopeRef?: string | null;
    /** Filial do perfil; nulo quando vale para todas as filiais. */
    companyId?: string | null;
    /** Perfil padrão da filial: só nome e descrição podem ser alterados. */
    preset?: boolean;
    status?: ActingProfileStatus;
    createdAt?: string;
    updatedAt?: string;
};

export type ActingProfileCreateDto = {
    name: string;
    description?: string;
    system: SystemScope;
    dataScope: DataScope;
    scopeRef?: string | null;
};

/** Usuários ainda vinculados ao perfil de atuação (aviso antes de excluir). */
export class ActingProfileUsage {
    userCount!: number;
    /** Até 8 nomes, em ordem alfabética. */
    userNames!: string[];
}
