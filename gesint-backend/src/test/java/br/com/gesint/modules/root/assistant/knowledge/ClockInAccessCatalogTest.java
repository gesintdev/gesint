package br.com.gesint.modules.root.assistant.knowledge;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.ObjectMapper;

class ClockInAccessCatalogTest {

    private AssistantKnowledgeCatalogLoader catalog;

    @BeforeEach
    void loadCatalog() {
        catalog = new AssistantKnowledgeCatalogLoader(new ObjectMapper());
        catalog.load();
    }

    @Test
    void registeringOwnClockInDoesNotNameGestaoDePonto() {
        String question = "onde eu consigo registrar meu ponto?";

        assertThat(catalog.leadingOpenAccessItem(question).getId()).isEqualTo("gp-clock-in");
        assertThat(catalog.bestScoreBySystem(question)).isEmpty();
    }

    @Test
    void publicPageIsRegistrationNotTheProduct() {
        assertThat(catalog.leadingOpenAccessItem("onde fica a página de ponto?").getId())
                .isEqualTo("gp-clock-in");
    }

    @Test
    void managementStillNamesGestaoDePonto() {
        assertThat(catalog.leadingOpenAccessItem("como fecho o espelho de ponto?")).isNull();
        assertThat(catalog.bestScoreBySystem("como fecho o espelho de ponto?")).containsKey("GP");

        assertThat(catalog.leadingOpenAccessItem("onde fica o controle de ponto?")).isNull();
        assertThat(catalog.bestScoreBySystem("onde fica o banco de horas?")).containsKey("GP");
    }
}
