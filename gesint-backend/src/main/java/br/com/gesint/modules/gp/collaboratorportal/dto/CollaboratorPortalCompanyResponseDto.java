package br.com.gesint.modules.gp.collaboratorportal.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class CollaboratorPortalCompanyResponseDto {
    private final String companyName;
    private final String tenantSlug;
}
