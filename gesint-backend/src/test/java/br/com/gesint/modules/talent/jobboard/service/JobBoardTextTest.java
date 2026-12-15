package br.com.gesint.modules.talent.jobboard.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class JobBoardTextTest {

    @Test
    void buscaIgnoraAcentoEMaiusculas() {
        assertThat(JobBoardText.normalize("  Analista de  Gestão ")).isEqualTo("analista de gestao");
        assertThat(JobBoardText.searchable("Técnico", null, "São Paulo")).isEqualTo("tecnico sao paulo");
    }

    @Test
    void termosTiramCuringasDoLikeELimitamQuantidade() {
        assertThat(JobBoardText.terms("analista% _dados\\ a")).containsExactly("analista", "dados");
        assertThat(JobBoardText.terms("a b c d e f g h i j k l m n o p q r s t u v w x y z aa bb cc dd ee ff gg hh ii jj"))
                .hasSize(8);
        assertThat(JobBoardText.terms(null)).isEmpty();
    }

    @Test
    void slugDaVagaSoComLetrasNumerosEHifen() {
        assertThat(JobBoardText.slug("Analista de DP / Folha (Pleno)")).isEqualTo("analista-de-dp-folha-pleno");
    }
}
