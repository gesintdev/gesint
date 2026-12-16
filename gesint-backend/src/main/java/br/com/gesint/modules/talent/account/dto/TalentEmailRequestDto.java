package br.com.gesint.modules.talent.account.dto;

import jakarta.validation.constraints.Size;

/** So o e-mail: reenviar o codigo ou pedir nova senha. */
public record TalentEmailRequestDto(@Size(max = 200) String email) {}
