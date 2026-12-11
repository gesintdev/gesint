package br.com.gesint.modules.gp.attendance.domain;

import java.util.Collection;

import br.com.gesint.core.report.ReportTone;

/** Rotulos e tons de situacao do dia e de alertas, comuns ao espelho e aos relatorios do GP. */
public final class AttendanceDayLabels {

    private AttendanceDayLabels() {}

    /** Situacao do dia; {@code null} quando nao ha nada a mostrar (dia normal). */
    public static String situation(String status, int workedMinutes, String occurrenceType, String occurrenceOrigin) {
        return switch (status) {
            case "MISSING" -> "Sem registro";
            case "INCOMPLETE" -> "Incompleto";
            case "DAY_OFF" -> workedMinutes > 0 ? "Trabalho na folga" : "Folga";
            case "HOLIDAY" -> workedMinutes > 0 ? "Trabalho no feriado" : "Feriado";
            case "VACATION" -> "Férias";
            case "LEAVE" -> "Afastamento";
            case "UNJUSTIFIED_ABSENCE" -> "Falta";
            case "IN_PROGRESS" -> "Em andamento";
            case "PENDING_START", "NOT_EMPLOYED" -> null;
            default -> {
                if ("TIME_ADJUSTMENT".equals(occurrenceType)) {
                    yield "Ajustado";
                }
                yield "MANUAL".equals(occurrenceOrigin) ? "Lançado pelo RH" : null;
            }
        };
    }

    public static ReportTone situationTone(String status, int workedMinutes) {
        return switch (status) {
            case "MISSING", "UNJUSTIFIED_ABSENCE" -> ReportTone.ERROR;
            case "INCOMPLETE" -> ReportTone.WARNING;
            case "VACATION", "LEAVE" -> ReportTone.INFO;
            case "HOLIDAY", "DAY_OFF" -> workedMinutes > 0 ? ReportTone.PRIMARY : ReportTone.MUTED;
            default -> ReportTone.MUTED;
        };
    }

    /** Dia sem jornada (linha sombreada no espelho). */
    public static boolean isRest(String status) {
        return "DAY_OFF".equals(status) || "HOLIDAY".equals(status) || "VACATION".equals(status)
                || "LEAVE".equals(status) || "NOT_EMPLOYED".equals(status);
    }

    /** Alertas curtos do dia, separados por " · ". */
    public static String alerts(Collection<String> alerts, int lateMinutes, int earlyLeaveMinutes) {
        StringBuilder text = new StringBuilder();
        for (String alert : alerts) {
            String label = shortAlert(alert, lateMinutes, earlyLeaveMinutes);
            if (label != null) {
                if (!text.isEmpty()) {
                    text.append(" · ");
                }
                text.append(label);
            }
        }
        return text.toString();
    }

    private static String shortAlert(String alert, int lateMinutes, int earlyLeaveMinutes) {
        return switch (alert) {
            case "OVER_10_HOURS" -> "+10h";
            case "OVERTIME_OVER_2_HOURS" -> "extra +2h";
            case "NO_BREAK" -> "sem intervalo";
            case "SHORT_BREAK" -> "intervalo curto";
            case "OVER_6_HOURS_WITHOUT_BREAK" -> "+6h sem intervalo";
            case "SHORT_INTERJOURNEY" -> "interjornada";
            case "LATE_ARRIVAL" -> "atraso " + AttendanceTimeFormat.duration(lateMinutes);
            case "EARLY_LEAVE" -> "saída antecipada " + AttendanceTimeFormat.duration(earlyLeaveMinutes);
            case "PENDING_REQUEST" -> "ajuste pendente";
            default -> null;
        };
    }

    /** Nome completo do alerta (relatorio de conformidade). */
    public static String alertTitle(AttendanceAlertEnum alert) {
        return switch (alert) {
            case OVER_10_HOURS -> "Jornada acima de 10 horas";
            case OVERTIME_OVER_2_HOURS -> "Mais de 2 horas extras no dia";
            case NO_BREAK -> "Sem intervalo";
            case SHORT_BREAK -> "Intervalo menor que 1 hora";
            case OVER_6_HOURS_WITHOUT_BREAK -> "Mais de 6 horas sem intervalo";
            case SHORT_INTERJOURNEY -> "Descanso menor que 11 horas";
            case LATE_ARRIVAL -> "Atraso";
            case EARLY_LEAVE -> "Saída antecipada";
            case PENDING_REQUEST -> "Ajuste pendente";
        };
    }
}
