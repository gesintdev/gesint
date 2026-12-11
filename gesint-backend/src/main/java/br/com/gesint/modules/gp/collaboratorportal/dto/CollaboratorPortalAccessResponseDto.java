package br.com.gesint.modules.gp.collaboratorportal.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.OffsetDateTime;

/** Situacao do acesso ao Gesint Ponto, exibida no cadastro do colaborador no ERP. */
@Getter
@Builder
public class CollaboratorPortalAccessResponseDto {
    private final CollaboratorPortalAccessStatusEnum status;
    private final OffsetDateTime pinSetAt;
    private final OffsetDateTime lastLoginAt;
    private final OffsetDateTime lockedUntil;
    private final long activeSessions;
    private final String companyCode;
    private final String collaboratorCode;
}
