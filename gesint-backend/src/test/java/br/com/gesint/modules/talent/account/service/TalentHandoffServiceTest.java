package br.com.gesint.modules.talent.account.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TalentHandoffServiceTest {

    @Test
    void destinoSoAceitaPaginasDoPortalDaEmpresa() {
        assertThat(TalentHandoffService.safeDestination("/careers/portal")).isEqualTo("/careers/portal");
        assertThat(TalentHandoffService.safeDestination("/careers/analista-de-dp")).isEqualTo("/careers/analista-de-dp");
        assertThat(TalentHandoffService.safeDestination("/careers/portal/pre-admission?token=abc.DEF-123"))
                .isEqualTo("/careers/portal/pre-admission?token=abc.DEF-123");

        // Outro site, outra area do ERP, protocolo, barra dupla ou parametro extra: volta ao portal.
        assertThat(TalentHandoffService.safeDestination("https://evil.example/careers")).isEqualTo("/careers/portal");
        assertThat(TalentHandoffService.safeDestination("//evil.example")).isEqualTo("/careers/portal");
        assertThat(TalentHandoffService.safeDestination("/dashboard")).isEqualTo("/careers/portal");
        assertThat(TalentHandoffService.safeDestination("/careers/portal?next=//evil")).isEqualTo("/careers/portal");
        assertThat(TalentHandoffService.safeDestination("/careers/../dashboard")).isEqualTo("/careers/portal");
        assertThat(TalentHandoffService.safeDestination(null)).isEqualTo("/careers/portal");
    }

    @Test
    void marcaDaAbaSoComCaracteresSeguros() {
        assertThat(TalentHandoffService.safeRef("aB3_-xYz0123456789")).isEqualTo("aB3_-xYz0123456789");
        assertThat(TalentHandoffService.safeRef("curta")).isNull();
        assertThat(TalentHandoffService.safeRef("abc&next=//evil.example0000")).isNull();
        assertThat(TalentHandoffService.safeRef(null)).isNull();
    }

    @Test
    void codigoGravadoSoComoHash() {
        String hash = TalentHandoffService.hash("codigo-de-teste");
        assertThat(hash).hasSize(64).matches("[0-9a-f]+").doesNotContain("codigo");
        assertThat(TalentHandoffService.hash("codigo-de-teste")).isEqualTo(hash);
        assertThat(TalentHandoffService.hash("codigo-de-teste2")).isNotEqualTo(hash);
    }
}
