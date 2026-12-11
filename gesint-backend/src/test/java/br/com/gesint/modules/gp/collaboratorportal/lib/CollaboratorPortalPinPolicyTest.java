package br.com.gesint.modules.gp.collaboratorportal.lib;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import br.com.gesint.modules.gp.collaboratorportal.exception.CollaboratorPortalException;
import br.com.gesint.modules.gp.collaboratorportal.exception.CollaboratorPortalExceptions;

class CollaboratorPortalPinPolicyTest {

    private static final LocalDate BIRTH_DATE = LocalDate.of(1958, 3, 7);

    @ParameterizedTest
    @ValueSource(strings = {"482913", "905172", "130599"})
    void acceptsSixDigitsWithoutObviousPattern(String pin) {
        assertThatCode(() -> CollaboratorPortalPinPolicy.validate(pin, BIRTH_DATE)).doesNotThrowAnyException();
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "12345", "1234567", "12a456", " 48291"})
    void rejectsAnythingButSixDigits(String pin) {
        assertThatThrownBy(() -> CollaboratorPortalPinPolicy.validate(pin, BIRTH_DATE))
                .isInstanceOf(CollaboratorPortalException.class)
                .hasFieldOrPropertyWithValue("code", CollaboratorPortalExceptions.PIN_FORMAT_CODE);
    }

    @ParameterizedTest
    @ValueSource(strings = {"111111", "000000", "123456", "345678", "654321", "987654", "070358"})
    void rejectsRepeatedSequencesAndBirthDate(String pin) {
        assertThatThrownBy(() -> CollaboratorPortalPinPolicy.validate(pin, BIRTH_DATE))
                .isInstanceOf(CollaboratorPortalException.class)
                .hasFieldOrPropertyWithValue("code", CollaboratorPortalExceptions.PIN_WEAK_CODE);
    }
}
