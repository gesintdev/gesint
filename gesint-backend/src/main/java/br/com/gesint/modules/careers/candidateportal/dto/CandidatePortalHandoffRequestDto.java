package br.com.gesint.modules.careers.candidateportal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Codigo de uso unico trazido do site depois do login com a conta Gesint. */
public record CandidatePortalHandoffRequestDto(@NotBlank @Size(max = 100) String code) {}
