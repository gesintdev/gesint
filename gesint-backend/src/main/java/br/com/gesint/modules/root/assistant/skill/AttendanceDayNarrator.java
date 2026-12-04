package br.com.gesint.modules.root.assistant.skill;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import br.com.gesint.modules.gp.attendance.domain.AttendanceAlertEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayEvaluation;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayStatusEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;

/**
 * Traduz a apuração de um dia para as palavras das telas do ponto. Os rótulos seguem
 * {@code time-labels.ts} do frontend.
 */
public final class AttendanceDayNarrator {

    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");
    private static final DateTimeFormatter DAY_MONTH = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter FULL_DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private AttendanceDayNarrator() {}

    public static String statusLabel(AttendanceDayStatusEnum status) {
        if (status == null) {
            return "—";
        }
        return switch (status) {
            case OK -> "Completo";
            case INCOMPLETE -> "Incompleto";
            case MISSING -> "Sem registro";
            case IN_PROGRESS -> "Em andamento";
            case PENDING_START -> "Aguardando entrada";
            case DAY_OFF -> "Folga";
            case HOLIDAY -> "Feriado";
            case VACATION -> "Férias";
            case LEAVE -> "Afastamento";
            case UNJUSTIFIED_ABSENCE -> "Falta";
            case NOT_EMPLOYED -> "Antes da admissão";
        };
    }

    public static String dayLabel(LocalDate date) {
        String weekday = date.getDayOfWeek().getDisplayName(TextStyle.SHORT, PT_BR).replace(".", "");
        return DAY_MONTH.format(date) + " (" + weekday + ")";
    }

    public static String fullDate(LocalDate date) {
        return date == null ? "—" : FULL_DATE.format(date);
    }

    /** "Entrada 08:02 · Intervalo 12:00–13:00 · Fim 17:10", com "sem registro" no que falta. */
    public static String punches(AttendanceDayEvaluation day) {
        if (day.getClockIn() == null && day.getBreakStart() == null && day.getBreakEnd() == null
                && day.getClockOut() == null) {
            return "Sem marcações";
        }
        StringBuilder text = new StringBuilder("Entrada ").append(clock(day.getClockIn()));
        if (day.getBreakStart() != null || day.getBreakEnd() != null) {
            text.append(" · Intervalo ").append(clock(day.getBreakStart())).append("–").append(clock(day.getBreakEnd()));
        }
        text.append(" · Fim do expediente ").append(clock(day.getClockOut()));
        return text.toString();
    }

    /** Para onde foi o saldo do dia, ou vazio quando o dia não mexe no saldo. */
    public static String balance(AttendanceDayEvaluation day) {
        List<String> parts = new ArrayList<>();
        if (day.getHourBankMinutes() > 0) {
            parts.add("crédito de " + AttendanceTimeFormat.duration(day.getHourBankMinutes()) + " no banco de horas");
        } else if (day.getHourBankMinutes() < 0) {
            parts.add("débito de " + AttendanceTimeFormat.duration(day.getHourBankMinutes()) + " no banco de horas");
        }
        if (day.getOvertimeMinutes() > 0) {
            parts.add(AttendanceTimeFormat.duration(day.getOvertimeMinutes()) + " de hora extra");
        }
        if (day.getDebitMinutes() > 0) {
            parts.add(AttendanceTimeFormat.duration(day.getDebitMinutes()) + " de falta de horas");
        }
        return String.join(" e ", parts);
    }

    /** Frase que explica a situação e o saldo do dia com a regra da apuração. */
    public static String explain(AttendanceDayEvaluation day, int toleranceMinutes) {
        String expected = AttendanceTimeFormat.duration(day.getExpectedMinutes());
        String worked = AttendanceTimeFormat.duration(day.getWorkedMinutes());
        String balance = balance(day);
        return switch (day.getStatus()) {
            case OK -> {
                int diff = day.getWorkedMinutes() - day.getExpectedMinutes();
                String base = "Jornada completa: " + worked + " trabalhadas de " + expected + " previstas.";
                if (diff != 0 && balance.isEmpty() && Math.abs(diff) <= toleranceMinutes) {
                    yield base + " A diferença de " + Math.abs(diff) + " min ficou dentro da tolerância de "
                            + toleranceMinutes + " min e não gerou saldo.";
                }
                yield balance.isEmpty() ? base + " Sem saldo no dia." : base + " Gerou " + balance + ".";
            }
            case INCOMPLETE -> "Falta " + missingPunch(day)
                    + ". O dia fica pendente e sem horas no saldo até o ajuste ser lançado ou aprovado.";
            case MISSING -> "Dia de trabalho pela escala sem nenhuma marcação e sem justificativa. "
                    + (balance.isEmpty() ? "Fica pendente." : "Gerou " + balance + ".");
            case IN_PROGRESS -> "Jornada de hoje em andamento, com " + worked
                    + " até agora. O saldo só entra quando a jornada fechar.";
            case PENDING_START -> "Ainda sem entrada registrada. Jornada prevista de " + expected + ".";
            case DAY_OFF -> day.getWorkedMinutes() > 0
                    ? "Folga pela escala com " + worked + " trabalhadas: tudo conta como "
                            + (balance.isEmpty() ? "crédito" : balance) + "."
                    : "Folga pela escala, sem jornada prevista.";
            case HOLIDAY -> day.getWorkedMinutes() > 0
                    ? "Feriado nacional com " + worked + " trabalhadas: tudo conta como "
                            + (balance.isEmpty() ? "crédito" : balance) + "."
                    : "Feriado nacional, sem jornada prevista.";
            case VACATION -> "Férias aprovadas: o dia não gera crédito nem débito.";
            case LEAVE -> "Afastamento, atestado ou abono aprovado: a jornada conta como cumprida, sem saldo.";
            case UNJUSTIFIED_ABSENCE -> "Falta injustificada lançada: desconta a jornada de " + expected
                    + (balance.isEmpty() ? "." : " (" + balance + ").");
            case NOT_EMPLOYED -> "Dia anterior à admissão.";
        };
    }

    public static List<String> alerts(AttendanceDayEvaluation day) {
        List<String> texts = new ArrayList<>();
        if (day.getAlerts() == null) {
            return texts;
        }
        for (AttendanceAlertEnum alert : AttendanceAlertEnum.values()) {
            if (day.hasAlert(alert)) {
                texts.add(alertText(day, alert));
            }
        }
        return texts;
    }

    static String alertText(AttendanceDayEvaluation day, AttendanceAlertEnum alert) {
        return switch (alert) {
            case OVER_10_HOURS -> "Acima de 10h: trabalhou " + AttendanceTimeFormat.duration(day.getWorkedMinutes())
                    + " (CLT art. 59)";
            case OVERTIME_OVER_2_HOURS -> "Mais de 2h extras: "
                    + AttendanceTimeFormat.duration(day.getWorkedMinutes() - day.getExpectedMinutes())
                    + " além da jornada (CLT art. 59)";
            case NO_BREAK -> "Sem intervalo numa jornada acima de 6h (CLT art. 71)";
            case SHORT_BREAK -> "Intervalo curto: " + AttendanceTimeFormat.duration(day.getBreakMinutes())
                    + ", o mínimo é 1h em jornada acima de 6h (CLT art. 71)";
            case OVER_6_HOURS_WITHOUT_BREAK -> "Bloco contínuo de trabalho acima de 6h";
            case SHORT_INTERJOURNEY -> "Interjornada: "
                    + (day.getRestBeforeMinutes() != null
                            ? AttendanceTimeFormat.duration(day.getRestBeforeMinutes())
                            : "menos de 11h")
                    + " de descanso desde a jornada anterior, o mínimo é 11h (CLT art. 66)";
            case LATE_ARRIVAL -> "Atraso de " + day.getLateMinutes() + " min (entrada " + clock(day.getClockIn())
                    + ", escala " + clock(day.getScheduledStart()) + ")";
            case EARLY_LEAVE -> "Saída antecipada de " + day.getEarlyLeaveMinutes() + " min (saída "
                    + clock(day.getClockOut()) + ", escala " + clock(day.getScheduledEnd()) + ")";
            case PENDING_REQUEST -> "Ajuste pendente: há solicitação aguardando decisão em Solicitações de ajuste";
        };
    }

    /** Dia que merece aparecer na resposta: algo a resolver, alerta ou saldo. */
    public static boolean isNotable(AttendanceDayEvaluation day) {
        if (day.getStatus() == AttendanceDayStatusEnum.NOT_EMPLOYED) {
            return false;
        }
        return day.isPending()
                || (day.getAlerts() != null && !day.getAlerts().isEmpty())
                || day.getHourBankMinutes() != 0
                || day.getOvertimeMinutes() != 0
                || day.getDebitMinutes() != 0
                || day.getStatus() == AttendanceDayStatusEnum.UNJUSTIFIED_ABSENCE
                || day.getStatus() == AttendanceDayStatusEnum.IN_PROGRESS;
    }

    private static String missingPunch(AttendanceDayEvaluation day) {
        List<String> missing = new ArrayList<>();
        if (day.getClockIn() == null) {
            missing.add("a entrada");
        }
        if (day.getBreakStart() == null && day.getBreakEnd() != null) {
            missing.add("a saída para o intervalo");
        }
        if (day.getBreakStart() != null && day.getBreakEnd() == null) {
            missing.add("o retorno do intervalo");
        }
        if (day.getClockOut() == null) {
            missing.add("o fim do expediente");
        }
        return missing.isEmpty() ? "marcação" : String.join(" e ", missing);
    }

    private static String clock(LocalTime time) {
        return time == null ? "sem registro" : AttendanceTimeFormat.clock(time);
    }
}
