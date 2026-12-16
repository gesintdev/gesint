package br.com.gesint.modules.careers.candidateportal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Codigo de uso unico trazido do site depois do login com a conta Gesint. */
@Getter
@Setter
@NoArgsConstructor
public class CandidatePortalHandoffRequestDto {
    @NotBlank
    @Size(max = 100)
    private String code;
}
