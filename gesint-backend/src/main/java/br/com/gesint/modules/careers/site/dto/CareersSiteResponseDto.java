package br.com.gesint.modules.careers.site.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

import br.com.gesint.modules.careers.page.dto.CareersBlockDto;

/** Pagina da empresa (/careers): blocos publicados + vagas abertas. */
@Getter
@Builder
public class CareersSiteResponseDto {
    private final String organizationName;
    /** false: nenhuma pagina publicada, o site usa o layout padrao (capa + vagas). */
    private final boolean customized;
    private final CareersBrandingDto branding;
    private final List<CareersBlockDto> blocks;
    private final List<CareersVacancySummaryDto> vacancies;
    private final CareersPrivacyDto privacy;
    /** Conta Gesint no site ({@code https://www.gesint.com.br/account}): a pagina da vaga abre o login dela num popup. */
    private final String accountUrl;
    /** Endereco desta empresa para a conta Gesint ({@code company} da tela de login do site). */
    private final String accountCompany;
}
