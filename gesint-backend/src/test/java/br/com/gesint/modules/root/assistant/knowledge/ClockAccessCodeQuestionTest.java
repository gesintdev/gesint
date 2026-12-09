package br.com.gesint.modules.root.assistant.knowledge;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ClockAccessCodeQuestionTest {

    @Test
    void namedPersonAsksForTheClockCode() {
        String question = "qual o codigo de registro de ponto do flavio henrique?";

        assertThat(ClockAccessCodeQuestion.matches(question)).isTrue();
        assertThat(ClockAccessCodeQuestion.isSelf(question)).isFalse();
        assertThat(ClockAccessCodeQuestion.personName(question)).isEqualTo("flavio henrique");
    }

    @Test
    void ownClockCodeIsSelf() {
        String question = "qual o meu código de ponto?";

        assertThat(ClockAccessCodeQuestion.matches(question)).isTrue();
        assertThat(ClockAccessCodeQuestion.isSelf(question)).isTrue();
        assertThat(ClockAccessCodeQuestion.personName(question)).isEmpty();
    }

    @Test
    void howToRegisterStaysGeneric() {
        assertThat(ClockAccessCodeQuestion.matches("onde eu consigo registrar meu ponto?")).isFalse();
        assertThat(ClockAccessCodeQuestion.matches("onde fica a página de ponto?")).isFalse();
        assertThat(ClockAccessCodeQuestion.matches("qual o código de registro de ponto?")).isFalse();
    }

    @Test
    void roleWordIsNotTheName() {
        assertThat(ClockAccessCodeQuestion.personName("qual o código do colaborador flavio henrique"))
                .isEqualTo("flavio henrique");
    }
}
