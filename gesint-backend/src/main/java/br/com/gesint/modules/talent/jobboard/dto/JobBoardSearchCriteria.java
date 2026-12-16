package br.com.gesint.modules.talent.jobboard.dto;

import java.math.BigDecimal;
import java.util.List;

import lombok.Builder;

/** Filtros da busca do Portal de Vagas. Valores ja normalizados pelo service. */
@Builder
public record JobBoardSearchCriteria(
        List<String> terms,
        String stateCode,
        String city,
        List<String> workModalities,
        List<String> contractTypes,
        List<String> seniorityLevels,
        BigDecimal salaryMin,
        boolean withSalaryOnly,
        Integer postedWithinDays,
        boolean affirmativePcdOnly,
        String companySlug,
        String sort,
        int page,
        int size) {}
