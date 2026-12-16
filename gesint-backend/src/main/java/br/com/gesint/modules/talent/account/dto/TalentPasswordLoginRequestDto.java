package br.com.gesint.modules.talent.account.dto;

import jakarta.validation.constraints.Size;

/** Login por e-mail e senha. */
public record TalentPasswordLoginRequestDto(@Size(max = 200) String email, @Size(max = 200) String password) {}
