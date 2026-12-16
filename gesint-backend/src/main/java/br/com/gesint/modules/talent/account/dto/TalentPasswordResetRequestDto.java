package br.com.gesint.modules.talent.account.dto;

import jakarta.validation.constraints.Size;

/** Nova senha com o codigo recebido no e-mail. */
public record TalentPasswordResetRequestDto(@Size(max = 200) String email, @Size(max = 20) String code, @Size(max = 200) String password) {}
