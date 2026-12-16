package br.com.gesint.modules.talent.account.dto;

import java.time.Instant;
import java.util.UUID;

/** Codigo de confirmacao por e-mail pendente (uso interno; o hash nunca sai do backend). */
public record TalentEmailCode(
        UUID id,
        String email,
        String fullName,
        String passwordHash,
        String codeHash,
        int attempts,
        int sendCount,
        Instant lastSentAt,
        Instant createdAt,
        Instant expiresAt) {}
