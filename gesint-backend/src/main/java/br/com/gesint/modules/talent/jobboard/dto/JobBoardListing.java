package br.com.gesint.modules.talent.jobboard.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

import lombok.Builder;

/**
 * Linha de {@code talent.job_board_listing}. Uso interno: {@code clientId}, {@code tenantSlug},
 * {@code vacancyId} e {@code vacancySlug} nunca saem na API publica.
 */
@Builder(toBuilder = true)
public record JobBoardListing(
        UUID id,
        String publicSlug,
        UUID clientId,
        String tenantSlug,
        UUID vacancyId,
        String vacancySlug,
        boolean confidential,
        String companyName,
        String companySlug,
        UUID companyLogoObjectId,
        String jobTitle,
        String department,
        String locationText,
        String cityName,
        String stateCode,
        String workModality,
        String contractType,
        String seniorityLevel,
        String workSchedule,
        BigDecimal salaryMin,
        BigDecimal salaryMax,
        boolean affirmativePcd,
        boolean publishGoogleJobs,
        Integer returnSlaDays,
        String description,
        String activities,
        String assignments,
        String requirements,
        String benefits,
        OffsetDateTime publishedAt,
        LocalDate expectedCompletionDate,
        String searchText) {}
