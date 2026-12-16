package br.com.gesint.modules.collaboratorportal.lib;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.regex.Pattern;

import br.com.gesint.modules.collaboratorportal.exception.CollaboratorPortalException;

/**
 * Regras do PIN do Portal do Colaborador: 6 numeros, sem padroes faceis de adivinhar.
 * O bloqueio progressivo protege contra tentativa e erro; esta regra evita os PINs que um colega
 * ou parente acertaria nas primeiras tentativas.
 */
public final class CollaboratorPortalPinPolicy {

    public static final int LENGTH = 6;

    private static final Pattern SIX_DIGITS = Pattern.compile("^\\d{6}$");
    private static final DateTimeFormatter BIRTH_DATE_PIN = DateTimeFormatter.ofPattern("ddMMyy");

    private CollaboratorPortalPinPolicy() {}

    public static void validate(String pin, LocalDate birthDate) {
        if (pin == null || !SIX_DIGITS.matcher(pin).matches()) {
            throw CollaboratorPortalException.pinFormat();
        }
        if (allSame(pin) || isSequence(pin, 1) || isSequence(pin, -1)) {
            throw CollaboratorPortalException.pinWeak();
        }
        if (birthDate != null && pin.equals(birthDate.format(BIRTH_DATE_PIN))) {
            throw CollaboratorPortalException.pinWeak();
        }
    }

    private static boolean allSame(String pin) {
        return pin.chars().distinct().count() == 1;
    }

    private static boolean isSequence(String pin, int step) {
        for (int index = 1; index < pin.length(); index++) {
            if (pin.charAt(index) - pin.charAt(index - 1) != step) {
                return false;
            }
        }
        return true;
    }
}
