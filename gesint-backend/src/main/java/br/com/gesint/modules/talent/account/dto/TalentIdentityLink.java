package br.com.gesint.modules.talent.account.dto;

import java.util.UUID;

/** Vinculo da identidade com o candidato de uma empresa (uso interno). */
public record TalentIdentityLink(UUID clientId, String tenantSlug, UUID candidateId) {}
