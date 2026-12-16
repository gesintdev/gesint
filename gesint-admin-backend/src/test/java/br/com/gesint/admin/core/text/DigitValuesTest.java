package br.com.gesint.admin.core.text;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class DigitValuesTest {

    @Test
    void tiraAMascaraDeUmTelefone() {
        assertThat(DigitValues.digits("(61) 3493-9002")).isEqualTo("6134939002");
        assertThat(DigitValues.digits(" - ")).isNull();
        assertThat(DigitValues.digits(null)).isNull();
    }

    @Test
    void variosTelefonesFicamSoComDigitosSeparadosPorPontoEVirgula() {
        assertThat(DigitValues.digitsList("(61) 3493-9002; (62) 99999-8888\n(61) 3493-9002"))
                .isEqualTo("6134939002;62999998888");
        assertThat(DigitValues.digitsList(" ; ")).isNull();
    }
}
