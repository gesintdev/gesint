package br.com.gesint.modules.talent.jobboard.dto;

import lombok.Builder;
import lombok.Getter;

/** Empresa no Portal de Vagas (so empresas com vaga aberta e nao confidencial). */
@Getter
@Builder
public class JobBoardCompanyDto {
    private final String slug;
    private final String name;
    private final boolean hasLogo;
    private final String careersUrl;
    private final long openJobs;
}
