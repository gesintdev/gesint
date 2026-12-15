package br.com.gesint.modules.talent.jobboard.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import lombok.Builder;
import lombok.Getter;

/** Vaga na lista do Portal de Vagas. Vaga confidencial vem sem empresa. */
@Getter
@Builder
public class JobBoardJobSummaryDto {
    private final String publicSlug;
    private final String jobTitle;
    private final boolean confidential;
    private final String companyName;
    private final String companySlug;
    private final boolean companyHasLogo;
    private final String cityName;
    private final String stateCode;
    private final String locationText;
    private final String workModality;
    private final String contractType;
    private final String seniorityLevel;
    private final BigDecimal salaryMin;
    private final BigDecimal salaryMax;
    private final boolean affirmativePcd;
    private final OffsetDateTime publishedAt;
}
