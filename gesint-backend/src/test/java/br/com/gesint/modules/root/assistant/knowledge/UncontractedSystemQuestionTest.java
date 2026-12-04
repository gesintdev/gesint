package br.com.gesint.modules.root.assistant.knowledge;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

class UncontractedSystemQuestionTest {

    @Test
    void latestMessageNamesTheSystem() {
        assertThat(UncontractedSystemQuestion.subject(List.of(Map.of("GP", 40))))
                .isEqualTo("GP");
    }

    @Test
    void followUpKeepsTheSystemOfThePreviousMessage() {
        assertThat(UncontractedSystemQuestion.subject(List.of(Map.of("GP", 40), Map.of())))
                .isEqualTo("GP");
    }

    @Test
    void aClearNewSubjectReplacesThePreviousOne() {
        assertThat(UncontractedSystemQuestion.subject(List.of(Map.of("GP", 40), Map.of("DP", 30))))
                .isEqualTo("DP");
    }

    @Test
    void tiedScoresAreNotASubject() {
        assertThat(UncontractedSystemQuestion.subject(List.of(Map.of("DP", 44, "GP", 22))))
                .isEqualTo("DP");
        assertThat(UncontractedSystemQuestion.subject(List.of(Map.of("DP", 22, "RH", 22))))
                .isNull();
    }

    @Test
    void anyCatalogSystemCanWin() {
        assertThat(UncontractedSystemQuestion.subject(List.of(Map.of("FIN", 30))))
                .isEqualTo("FIN");
    }

    @Test
    void greetingHasNoSystem() {
        assertThat(UncontractedSystemQuestion.subject(List.of(Map.of()))).isNull();
    }
}
