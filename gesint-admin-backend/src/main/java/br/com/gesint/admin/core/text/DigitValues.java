package br.com.gesint.admin.core.text;

import java.util.Arrays;
import java.util.stream.Collectors;

/**
 * Telefone, CEP e documentos sao gravados so com digitos (lei do sistema: nenhum dado
 * mascarado no banco). A mascara e do frontend e dos relatorios.
 */
public final class DigitValues {

    /** Separador de varios telefones num campo so (ex.: telefone da filial). */
    public static final String SEPARATOR = ";";

    private DigitValues() {}

    /** Valor so com digitos; null quando nao sobra digito. */
    public static String digits(String value) {
        if (value == null) return null;
        String digits = value.replaceAll("\\D", "");
        return digits.isEmpty() ? null : digits;
    }

    /** Varios telefones separados por ";" ou quebra de linha, cada um so com digitos. */
    public static String digitsList(String value) {
        if (value == null) return null;
        String joined = Arrays.stream(value.split("[;\\r\\n]"))
                .map(DigitValues::digits)
                .filter(phone -> phone != null)
                .distinct()
                .collect(Collectors.joining(SEPARATOR));
        return joined.isEmpty() ? null : joined;
    }
}
