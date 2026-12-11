package br.com.gesint.modules.gp.collaboratorportal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CollaboratorPortalLoginRequestDto {

    @NotBlank
    @Size(max = 20)
    private String cpf;

    @NotBlank
    @Size(max = 20)
    private String pin;

    @Size(max = 120)
    private String deviceLabel;
}
