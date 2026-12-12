/** Usuário ativo com perfil de atuação ativo, elegível a gestor responsável do departamento. */
export class DepartmentManagerCandidate {
    collaboratorId!: string;
    userId!: string;
    name!: string;
    username?: string;
    actingProfileNames!: string[];
}
