package br.com.gesint.modules.talent.jobboard.dto;

import java.time.LocalDate;
import java.util.List;

import br.com.gesint.modules.careers.site.dto.CareersPrivacyDto;
import lombok.Builder;
import lombok.Getter;

/** Pagina da vaga no Portal de Vagas, com o aviso de privacidade que o candidato aceita. */
@Getter
@Builder
public class JobBoardJobDetailDto {
    private final JobBoardJobSummaryDto summary;
    private final String department;
    private final String workSchedule;
    private final String description;
    private final String activities;
    private final String assignments;
    private final String requirements;
    private final String benefits;
    private final Integer returnSlaDays;
    private final LocalDate expectedCompletionDate;
    private final boolean publishGoogleJobs;
    /** Pagina de carreiras da empresa (null na vaga confidencial). */
    private final String companyCareersUrl;
    private final CareersPrivacyDto privacy;
    private final List<JobBoardJobSummaryDto> similar;
}
