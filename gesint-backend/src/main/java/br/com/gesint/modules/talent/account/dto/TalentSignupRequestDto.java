package br.com.gesint.modules.talent.account.dto;

import jakarta.validation.constraints.Size;

/** Pedido de conta por e-mail e senha (a conta so nasce com o codigo confirmado). */
public record TalentSignupRequestDto(@Size(max = 200) String fullName, @Size(max = 200) String email, @Size(max = 200) String password) {}
