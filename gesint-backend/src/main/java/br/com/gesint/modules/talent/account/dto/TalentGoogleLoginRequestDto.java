package br.com.gesint.modules.talent.account.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** ID token que o site recebeu do Google na troca do codigo, e o nonce que o site gerou ao abrir o login. */
public record TalentGoogleLoginRequestDto(
        @NotBlank @Size(max = 4096) String idToken, @NotBlank @Size(max = 128) String nonce) {}
