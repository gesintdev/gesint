package br.com.gesint.modules.gp.collaboratorportal.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.OffsetDateTime;

@Getter
@Builder
public class CollaboratorPortalTokenResponseDto {
    private final String accessToken;
    private final String refreshToken;
    private final String tokenType;
    private final long expiresInSeconds;
    private final OffsetDateTime refreshExpiresAt;
    private final String tenantSlug;
    private final String companyName;
    private final String collaboratorName;
}
