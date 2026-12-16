package br.com.gesint.modules.talent.account.dto;

import java.time.OffsetDateTime;

/** Sessao nova: o site guarda o token em cookie httpOnly e nunca o entrega ao navegador. */
public record TalentSessionDto(String token, OffsetDateTime expiresAt, String fullName, String email) {}
