package br.com.gesint.core.report;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.Locale;

/** Formatos comuns dos relatorios (datas, documentos, periodo). */
public final class ReportFormat {

    public static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");
    public static final Locale PT_BR = Locale.forLanguageTag("pt-BR");

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm");

    private ReportFormat() {}

    public static String date(LocalDate date) {
        return date == null ? "" : DATE.format(date);
    }

    public static String day(LocalDate date) {
        return date == null ? "" : DAY.format(date);
    }

    /** Data local (Sao Paulo) de um instante. */
    public static String date(OffsetDateTime value) {
        return value == null ? "" : DATE.format(value.atZoneSameInstant(ZONE));
    }

    public static String dateTime(OffsetDateTime value) {
        return value == null ? "" : value.atZoneSameInstant(ZONE).format(DATE_TIME);
    }

    /** "seg", "ter"... */
    public static String weekday(LocalDate date) {
        return date == null ? "" : date.getDayOfWeek().getDisplayName(TextStyle.SHORT, PT_BR).replace(".", "");
    }

    public static String period(LocalDate start, LocalDate end) {
        return date(start) + " a " + date(end);
    }

    public static String orDash(String value) {
        return value == null || value.isBlank() ? "-" : value;
    }

    public static String cpf(String cpf) {
        if (cpf == null) {
            return null;
        }
        String digits = cpf.replaceAll("\\D", "");
        return digits.length() == 11
                ? digits.substring(0, 3) + "." + digits.substring(3, 6) + "." + digits.substring(6, 9) + "-" + digits.substring(9)
                : cpf;
    }

    public static String cnpj(String cnpj) {
        if (cnpj == null) {
            return null;
        }
        String digits = cnpj.replaceAll("\\D", "");
        return digits.length() == 14
                ? digits.substring(0, 2) + "." + digits.substring(2, 5) + "." + digits.substring(5, 8) + "/"
                        + digits.substring(8, 12) + "-" + digits.substring(12)
                : cnpj;
    }

    /** R$ 1.234,56 (nulo = R$ 0,00). */
    public static String money(BigDecimal value) {
        return NumberFormat.getCurrencyInstance(PT_BR).format(value == null ? BigDecimal.ZERO : value);
    }

    /** 1.234,5 (ate 4 casas, sem zeros sobrando); nulo = "-". */
    public static String number(BigDecimal value) {
        if (value == null) {
            return "-";
        }
        NumberFormat format = NumberFormat.getNumberInstance(PT_BR);
        format.setMaximumFractionDigits(4);
        return format.format(value);
    }

    /** 12,5% */
    public static String percent(long part, long total) {
        return total == 0 ? "-" : String.format(PT_BR, "%.1f%%", part * 100.0 / total);
    }

    /** "1 registro" / "3 registros". */
    public static String count(long value, String singular, String plural) {
        return value + " " + (value == 1 ? singular : plural);
    }
}
