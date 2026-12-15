package br.com.gesint.modules.talent.account.dto;

import java.time.OffsetDateTime;
import java.util.List;

import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalTimelineStepDto;
import lombok.Builder;

/**
 * Uma candidatura do candidato, em qualquer empresa. Sem id interno. Vaga confidencial: sem nome da empresa
 * e sem link do portal dela. {@code publicSlug} vazio quando a vaga saiu do Portal de Vagas.
 */
@Builder
public record TalentApplicationDto(
        String publicSlug,
        String jobTitle,
        String companyName,
        boolean confidential,
        String location,
        OffsetDateTime appliedAt,
        String stageKey,
        String stageLabel,
        String resultLabel,
        List<CandidatePortalTimelineStepDto> timeline,
        boolean offerPending,
        String companyPortalUrl) {}
