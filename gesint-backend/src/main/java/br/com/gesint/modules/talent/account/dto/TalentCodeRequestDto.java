package br.com.gesint.modules.talent.account.dto;

import jakarta.validation.constraints.Size;

/** Codigo de 6 digitos recebido no e-mail. */
public record TalentCodeRequestDto(@Size(max = 200) String email, @Size(max = 20) String code) {}
