package br.com.gesint.modules.gp.collaboratorportal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CollaboratorPortalChangePinRequestDto {

    @NotBlank
    @Size(max = 20)
    private String currentPin;

    @NotBlank
    @Size(max = 20)
    private String newPin;
}
