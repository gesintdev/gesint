package br.com.gesint.modules.talent.account.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import br.com.gesint.core.exception.BusinessException;

class TalentEmailAccountServiceTest {

    @Test
    void codigoTemSempreSeisDigitos() {
        for (int i = 0; i < 200; i++) {
            assertThat(TalentEmailAccountService.newCode()).matches("\\d{6}");
        }
    }

    @Test
    void senhaPedeOitoAteSetentaEDoisComLetrasENumeros() {
        TalentEmailAccountService.validatePassword("abcdef12");
        TalentEmailAccountService.validatePassword("Sênha segura 2026");
        assertThatThrownBy(() -> TalentEmailAccountService.validatePassword("abc12")).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> TalentEmailAccountService.validatePassword("abcdefgh")).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> TalentEmailAccountService.validatePassword("12345678")).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> TalentEmailAccountService.validatePassword("a1".repeat(37))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> TalentEmailAccountService.validatePassword(null)).isInstanceOf(BusinessException.class);
    }

    @Test
    void emailENomeSaoNormalizados() {
        assertThat(TalentEmailAccountService.normalizeEmail("  Maria.Silva@Exemplo.COM ")).isEqualTo("maria.silva@exemplo.com");
        assertThatThrownBy(() -> TalentEmailAccountService.normalizeEmail("maria@exemplo")).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> TalentEmailAccountService.normalizeEmail("maria silva@exemplo.com"))
                .isInstanceOf(BusinessException.class);
        assertThat(TalentEmailAccountService.normalizeName("  Maria   da  Silva ")).isEqualTo("Maria da Silva");
        assertThatThrownBy(() -> TalentEmailAccountService.normalizeName("Maria")).isInstanceOf(BusinessException.class);
    }
}
