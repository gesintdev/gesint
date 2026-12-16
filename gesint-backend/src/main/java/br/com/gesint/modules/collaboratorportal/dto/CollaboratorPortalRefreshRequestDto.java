package br.com.gesint.modules.collaboratorportal.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CollaboratorPortalRefreshRequestDto {

    @NotBlank
    private String refreshToken;
}
