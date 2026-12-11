package br.com.gesint.modules.gp.collaboratorportal.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Getter
@Builder
public class CollaboratorPortalSessionResponseDto {
    private final UUID id;
    private final String deviceLabel;
    private final OffsetDateTime createdAt;
    private final OffsetDateTime lastUsedAt;
    private final boolean current;
}
