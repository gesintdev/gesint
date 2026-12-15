package br.com.gesint.modules.talent.jobboard.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;

import br.com.gesint.modules.talent.jobboard.dto.JobBoardSearchCriteria;

/** Filtro vindo da URL publica: so valores conhecidos passam, o resto e ignorado. */
class JobBoardServiceCriteriaTest {

    @Test
    void aceitaSoOpcoesConhecidas() {
        JobBoardSearchCriteria criteria = JobBoardService.toCriteria(new JobBoardSearchParams(
                "Analista", "go", "Goiânia", List.of("remoto", "lua"), List.of("CLT", "x'; drop"), List.of("pleno"),
                new BigDecimal("3000"), true, 7, true, "Empresa-A", "salario", 2, 500));

        assertThat(criteria.terms()).containsExactly("analista");
        assertThat(criteria.stateCode()).isEqualTo("GO");
        assertThat(criteria.city()).isEqualTo("goiania");
        assertThat(criteria.workModalities()).containsExactly("REMOTO");
        assertThat(criteria.contractTypes()).containsExactly("CLT");
        assertThat(criteria.seniorityLevels()).containsExactly("PLENO");
        assertThat(criteria.postedWithinDays()).isEqualTo(7);
        assertThat(criteria.companySlug()).isEqualTo("empresa-a");
        assertThat(criteria.sort()).isEqualTo("salario");
        assertThat(criteria.size()).isEqualTo(JobBoardService.MAX_PAGE_SIZE);
    }

    @Test
    void valoresInvalidosViramPadrao() {
        JobBoardSearchCriteria criteria = JobBoardService.toCriteria(new JobBoardSearchParams(
                null, "Goias", null, null, null, null, new BigDecimal("-1"), null, 5, null, "../admin", "drop", -3, null));

        assertThat(criteria.stateCode()).isNull();
        assertThat(criteria.salaryMin()).isNull();
        assertThat(criteria.postedWithinDays()).isNull();
        assertThat(criteria.companySlug()).isNull();
        assertThat(criteria.sort()).isEqualTo("relevancia");
        assertThat(criteria.page()).isZero();
        assertThat(criteria.size()).isEqualTo(20);
    }

    @Test
    void buscaSemNenhumFiltroUsaOsPadroes() {
        JobBoardSearchCriteria criteria = JobBoardService.toCriteria(new JobBoardSearchParams(
                null, null, null, null, null, null, null, null, null, null, null, null, null, null));

        assertThat(criteria.postedWithinDays()).isNull();
        assertThat(criteria.sort()).isEqualTo("relevancia");
        assertThat(criteria.page()).isZero();
        assertThat(criteria.size()).isEqualTo(20);
    }
}
