package br.com.gesint.modules.talent.jobboard.service;

import java.math.BigDecimal;
import java.util.List;

/** Parametros crus da busca (query string). O service valida e normaliza. */
public record JobBoardSearchParams(
        String q,
        String stateCode,
        String city,
        List<String> workModality,
        List<String> contractType,
        List<String> seniorityLevel,
        BigDecimal salaryMin,
        Boolean withSalary,
        Integer postedWithinDays,
        Boolean affirmativePcd,
        String company,
        String sort,
        Integer page,
        Integer size) {}
