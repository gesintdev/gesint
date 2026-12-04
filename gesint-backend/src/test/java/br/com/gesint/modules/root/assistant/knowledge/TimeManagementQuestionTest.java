package br.com.gesint.modules.root.assistant.knowledge;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

class TimeManagementQuestionTest {

    @Test
    void recognizesTimeClockSubjectsWithoutAccents() {
        assertThat(TimeManagementQuestion.mentions("Por que o banco de horas da Maria está negativo?")).isTrue();
        assertThat(TimeManagementQuestion.mentions("se eu trabalhar 8h15 com tolerancia de 10 min quanto gera?")).isTrue();
        assertThat(TimeManagementQuestion.mentions("quem está atrasado hoje?")).isTrue();
        assertThat(TimeManagementQuestion.mentions("como fecho o espelho do mês?")).isTrue();
    }

    @Test
    void publicPageLinkIsNotTheTeamScreen() {
        assertThat(TimeManagementQuestion.asksForPublicPageLink("me manda o link da pagina de ponto")).isTrue();
        assertThat(TimeManagementQuestion.asksForPublicPageLink("qual a url do registro de ponto?")).isTrue();
        assertThat(TimeManagementQuestion.asksForPublicPageLink("onde fica o controle de ponto?")).isFalse();
        assertThat(TimeManagementQuestion.asksForPublicPageLink("como funciona o registro de ponto?")).isFalse();
    }

    @Test
    void ignoresOtherModules() {
        assertThat(TimeManagementQuestion.mentions("como faço uma admissão?")).isFalse();
        assertThat(TimeManagementQuestion.mentions("onde cadastro uma vaga?")).isFalse();
    }

    @Test
    void keepsTheSubjectForAShortFollowUp() {
        List<String> conversation = List.of("como é calculado o banco de horas?", "e se forem 12 minutos?");

        assertThat(TimeManagementQuestion.isAbout(conversation, null)).isTrue();
    }

    @Test
    void dropsTheSubjectAfterTheConversationMovesOn() {
        List<String> conversation = List.of(
                "qual meu saldo de banco de horas?",
                "obrigado",
                "agora me ajuda com vagas",
                "onde fica candidatos?",
                "e as candidaturas?");

        assertThat(TimeManagementQuestion.isAbout(conversation, null)).isFalse();
    }

    @Test
    void treatsAnyTimeManagementMenuAsTheSubject() {
        assertThat(TimeManagementQuestion.isAbout(List.of("pra que serve?"), "Status dos colaboradores")).isTrue();
        assertThat(TimeManagementQuestion.isMenu("Preferências de ponto")).isTrue();
        assertThat(TimeManagementQuestion.isMenu("Férias")).isFalse();
    }
}
