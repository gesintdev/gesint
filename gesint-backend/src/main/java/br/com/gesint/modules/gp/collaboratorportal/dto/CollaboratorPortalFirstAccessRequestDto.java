package br.com.gesint.modules.gp.collaboratorportal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
public class CollaboratorPortalFirstAccessRequestDto {

    @NotBlank
    @Size(max = 20)
    private String collaboratorCode;

    @NotNull
    private LocalDate birthDate;

    @NotBlank
    @Size(max = 20)
    private String pin;

    @Size(max = 120)
    private String deviceLabel;
}
