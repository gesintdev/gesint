package br.com.gesint.modules.talent.jobboard.dto;

import java.util.List;
import java.util.Map;

import lombok.Builder;
import lombok.Getter;

/** Pagina da busca e contagem por filtro (para mostrar quantas vagas cada opcao traz). */
@Getter
@Builder
public class JobBoardSearchResultDto {
    private final List<JobBoardJobSummaryDto> items;
    private final int page;
    private final int size;
    private final long total;
    private final Map<String, Map<String, Long>> facets;
}
