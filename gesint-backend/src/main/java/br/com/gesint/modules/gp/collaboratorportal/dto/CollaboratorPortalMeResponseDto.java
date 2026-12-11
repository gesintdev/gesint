package br.com.gesint.modules.gp.collaboratorportal.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.UUID;

@Getter
@Builder
public class CollaboratorPortalMeResponseDto {
    private final UUID collaboratorId;
    private final String name;
    private final String socialName;
    private final UUID photoObjectId;
    private final String companyName;
}
