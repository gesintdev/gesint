package br.com.gesint.modules.dp.organization.department.dto;

import java.util.List;
import java.util.UUID;

import lombok.Builder;
import lombok.Getter;

/** Usuario que pode ser gestor responsavel de departamento (usuario ativo com perfil de atuacao ativo). */
@Getter
@Builder
public class DepartmentManagerCandidateDto {

    private final UUID collaboratorId;
    private final UUID userId;
    private final String name;
    private final String username;
    private final List<String> actingProfileNames;
}
