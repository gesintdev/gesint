package br.com.gesint.modules.root.assistant.skill;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import br.com.gesint.core.llm.LlmTool;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.dashboard.dto.TimeDashboardResponseDto;
import br.com.gesint.modules.gp.dashboard.service.ITimeDashboardService;
import br.com.gesint.modules.gp.report.dto.TimeStatusMetricEnum;
import br.com.gesint.modules.gp.report.dto.TimeStatusReportResponseDto;
import br.com.gesint.modules.gp.report.service.ITimeStatusReportService;
import br.com.gesint.modules.root.assistant.security.AssistantAuthorities;
import br.com.gesint.modules.root.assistant.activity.AssistantActivity;
import br.com.gesint.modules.root.assistant.dto.AssistantDeepLinkDto;

/**
 * Situação da equipe no ponto: o panorama do Painel ou a lista de um status do relatório
 * Status dos colaboradores. Só leitura, com a permissão de ver ponto.
 */
@Component
public class ConsultAttendanceStatusSkill implements AssistantSkill {

    private static final Logger log = LoggerFactory.getLogger(ConsultAttendanceStatusSkill.class);
    private static final String PANORAMA = "PANORAMA";
    private static final String STATUS_HREF = "/attendance/status";
    private static final String REQUESTS_HREF = "/attendance/requests";
    private static final int MAX_ROWS = 25;

    private final ITimeDashboardService dashboardService;
    private final ITimeStatusReportService statusReportService;
    private final ObjectMapper objectMapper;

    public ConsultAttendanceStatusSkill(
            ITimeDashboardService dashboardService,
            ITimeStatusReportService statusReportService,
            ObjectMapper objectMapper) {
        this.dashboardService = dashboardService;
        this.statusReportService = statusReportService;
        this.objectMapper = objectMapper;
    }

    @Override
    public List<String> requiredAnyAuthority() {
        return List.of("attendance:read", "attendancestatus:read");
    }

    @Override
    public String name() {
        return "consult_attendance_status";
    }

    @Override
    public LlmTool toolDefinition() {
        List<String> metrics = new ArrayList<>();
        metrics.add(PANORAMA);
        Arrays.stream(TimeStatusMetricEnum.values()).map(Enum::name).forEach(metrics::add);
        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put("metric", Map.of(
                "type", "string",
                "enum", metrics,
                "description", "PANORAMA = resumo do Painel (agora, limites da CLT, banco, ajustes pendentes, quem "
                        + "pede atenção). Hoje: WORKING trabalhando, ON_BREAK em intervalo, LATE atrasados, "
                        + "IN_OVERTIME em hora extra, EARLY_LEAVE_TODAY saída antecipada hoje, AWAY ausentes hoje. "
                        + "Período: ABSENTEEISM absenteísmo, OVERTIME horas além da jornada, OVER_10_HOURS acima "
                        + "de 10h, OVERTIME_OVER_2_HOURS mais de 2h extras, OVER_6_HOURS_WITHOUT_BREAK 6h sem pausa, "
                        + "NO_BREAK sem intervalo, SHORT_BREAK intervalo menor que 1h, SHORT_INTERJOURNEY "
                        + "interjornada menor que 11h, LATE_ARRIVAL atrasos, EARLY_LEAVE saídas antecipadas, "
                        + "MISSING_DAYS dias sem registro, INCOMPLETE_DAYS marcações incompletas."));
        properties.put("from", Map.of(
                "type", "string",
                "description", "Primeiro dia (AAAA-MM-DD) para panorama e status de período. Sem ele, dia 1 do mês."));
        properties.put("to", Map.of(
                "type", "string",
                "description", "Último dia (AAAA-MM-DD). Sem ele, hoje. Status de hoje ignora o período."));
        return LlmTool.builder()
                .name(name())
                .description(
                        "Consulta a situação da equipe no ponto: quem está trabalhando, atrasado ou ausente agora; "
                                + "absenteísmo, horas além da jornada, limites da CLT, faltas e marcações incompletas "
                                + "no período; ajustes aguardando decisão e saldo do banco da equipe (PANORAMA). "
                                + "Use para perguntas sobre várias pessoas. Para uma pessoa, use "
                                + "consult_collaborator_attendance.")
                .parameters(Map.of("type", "object", "properties", properties, "required", List.of("metric")))
                .build();
    }

    @Override
    public AssistantSkillResult execute(String argumentsJson) {
        JsonNode args = readArgs(argumentsJson);
        String metric = text(args, "metric").toUpperCase(Locale.ROOT);
        LocalDate from = date(args, "from");
        LocalDate to = date(args, "to");
        TimeStatusMetricEnum requested = metric.isEmpty() || PANORAMA.equals(metric) ? null : parseMetric(metric);
        // Painel = Painel do ponto (attendance:read); status por métrica = Status dos colaboradores.
        if (requested == null && !AssistantAuthorities.holds("attendance:read")) {
            return denied();
        }
        if (requested != null && !AssistantAuthorities.holds("attendancestatus:read")) {
            return denied();
        }
        try {
            if (metric.isEmpty() || PANORAMA.equals(metric)) {
                AssistantActivity.report("Consultando o painel do ponto...");
                return panorama(dashboardService.dashboard(from, to));
            }
            TimeStatusMetricEnum parsed = parseMetric(metric);
            if (parsed == null) {
                AssistantActivity.report("Consultando o painel do ponto...");
                return panorama(dashboardService.dashboard(from, to));
            }
            AssistantActivity.report("Consultando " + metricLabel(parsed).toLowerCase(Locale.ROOT) + "...");
            return status(statusReportService.report(parsed, from, to));
        } catch (AccessDeniedException ex) {
            return denied();
        } catch (RuntimeException ex) {
            log.warn("Attendance status consult failed: {}", ex.getMessage());
            return AssistantSkillResult.builder()
                    .success(false)
                    .directReply(true)
                    .contentForModel("Não consegui consultar o ponto da equipe agora.")
                    .build();
        }
    }

    private AssistantSkillResult panorama(TimeDashboardResponseDto data) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("periodo", period(data.getPeriodStart(), data.getPeriodEnd()));
        payload.put("colaboradoresNoQuadro", data.getRosterSize());

        TimeDashboardResponseDto.NowSnapshot now = data.getNow();
        if (now != null) {
            Map<String, Object> today = new LinkedHashMap<>();
            today.put("previstosParaTrabalharHoje", now.getExpectedToday());
            today.put("trabalhandoAgora", now.getWorking());
            today.put("emIntervalo", now.getOnBreak());
            today.put("atrasados", now.getLate());
            today.put("emHoraExtra", now.getInOvertime());
            today.put("jaEncerraram", now.getFinished());
            today.put("saidaAntecipada", now.getEarlyLeave());
            today.put("ausentesHoje", now.getAway());
            payload.put("agora", today);
        }

        TimeDashboardResponseDto.PeriodLimits limits = data.getLimits();
        if (limits != null) {
            Map<String, Object> period = new LinkedHashMap<>();
            period.put("horasPrevistas", AttendanceTimeFormat.duration(limits.getExpectedMinutes()));
            period.put("horasTrabalhadas", AttendanceTimeFormat.duration(limits.getWorkedMinutes()));
            period.put("horasAlemDaJornada", AttendanceTimeFormat.duration(limits.getOvertimeMinutes()));
            period.put("diasAcimaDe10h", limits.getOver10HoursDays());
            period.put("pessoasAcimaDe10h", limits.getOver10HoursCollaborators());
            period.put("diasComMaisDe2hExtras", limits.getOvertimeOver2HoursDays());
            period.put("diasComIntervaloMenorQue1h", limits.getShortBreakDays());
            period.put("diasSemIntervalo", limits.getNoBreakDays());
            period.put("dias6hSeguidas", limits.getOver6HoursWithoutBreakDays());
            period.put("diasComInterjornadaMenorQue11h", limits.getShortInterjourneyDays());
            period.put("diasComAtraso", limits.getLateArrivalDays());
            period.put("diasSemRegistro", limits.getMissingDays());
            period.put("diasIncompletos", limits.getIncompleteDays());
            period.put("absenteismo", String.format(Locale.forLanguageTag("pt-BR"), "%.1f%%", limits.getAbsenteeismPercent()));
            payload.put("periodoLimitesDaClt", period);
        }

        if (data.isHourBankEnabled() && data.getHourBank() != null) {
            TimeDashboardResponseDto.HourBankSnapshot bank = data.getHourBank();
            payload.put("bancoDeHorasDaEquipe", Map.of(
                    "saldoPositivo", AttendanceTimeFormat.signed(bank.getPositiveMinutes())
                            + " em " + bank.getCollaboratorsPositive() + " pessoa(s)",
                    "saldoNegativo", AttendanceTimeFormat.signed(bank.getNegativeMinutes())
                            + " em " + bank.getCollaboratorsNegative() + " pessoa(s)"));
        } else {
            payload.put("bancoDeHorasDaEquipe", "A empresa não usa banco de horas");
        }

        List<Map<String, Object>> pending = new ArrayList<>();
        if (data.getPendingRequests() != null) {
            for (TimeDashboardResponseDto.PendingRequest request : data.getPendingRequests()) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("colaborador", request.getCollaboratorName());
                row.put("tipo", requestTypeLabel(request.getRequestType()));
                if (request.getWorkDate() != null) {
                    row.put("dia", AttendanceDayNarrator.dayLabel(request.getWorkDate()));
                }
                pending.add(row);
            }
        }
        payload.put("ajustesAguardandoDecisao", Map.of("total", data.getPendingRequestsTotal(), "primeiros", pending));

        List<Map<String, Object>> attention = new ArrayList<>();
        if (data.getAttention() != null) {
            for (TimeDashboardResponseDto.AttentionRow row : data.getAttention()) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("colaborador", row.getCollaboratorName());
                item.put("diasComPendencia", row.getPendingDays());
                item.put("alertas", row.getAlerts());
                if (data.isHourBankEnabled()) {
                    item.put("bancoDeHoras", AttendanceTimeFormat.signed(row.getHourBankMinutes()));
                }
                attention.add(item);
            }
        }
        payload.put("quemPedeAtencao", attention);
        payload.put("orientacao", "Resumo do Painel da Gestão de Ponto, já em português. Responda só o que foi "
                + "perguntado, com estes números. Para ver as pessoas de cada número, o caminho é Gestão de Ponto > "
                + "Relatórios > Status dos colaboradores. Não cite nomes de campos.");

        List<AssistantDeepLinkDto> links = new ArrayList<>();
        links.add(AssistantDeepLinkDto.builder().label("Abrir Status dos colaboradores").href(STATUS_HREF).build());
        if (data.getPendingRequestsTotal() > 0) {
            links.add(AssistantDeepLinkDto.builder().label("Abrir Solicitações de ajuste").href(REQUESTS_HREF).build());
        }
        return AssistantSkillResult.builder().success(true).contentForModel(writeJson(payload)).links(links).build();
    }

    private AssistantSkillResult status(TimeStatusReportResponseDto report) {
        TimeStatusMetricEnum metric = report.getMetric();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("status", metricLabel(metric));
        payload.put("oQueSignifica", metricHelp(metric));
        payload.put("visao", metric.isToday() ? "Hoje" : "Período");
        payload.put("periodo", period(report.getPeriodStart(), report.getPeriodEnd()));
        List<TimeStatusReportResponseDto.Row> all = report.getRows() == null ? List.of() : report.getRows();
        payload.put("quantidadeDeLinhas", all.size());
        String valueLabel = valueLabel(metric);
        if (StringUtils.hasText(valueLabel) && metric != TimeStatusMetricEnum.SHORT_INTERJOURNEY
                && metric != TimeStatusMetricEnum.SHORT_BREAK) {
            payload.put("total" + capitalize(valueLabel), AttendanceTimeFormat.duration(report.getTotalMinutes()));
        }
        List<Map<String, Object>> rows = new ArrayList<>();
        for (TimeStatusReportResponseDto.Row source : all.stream().limit(MAX_ROWS).toList()) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("colaborador", source.getCollaboratorName());
            if (StringUtils.hasText(source.getDepartmentName())) {
                row.put("departamento", source.getDepartmentName());
            }
            if (source.getDate() != null) {
                row.put("dia", AttendanceDayNarrator.dayLabel(source.getDate()));
            }
            if (source.getClockIn() != null) {
                row.put("entrada", AttendanceTimeFormat.clock(source.getClockIn()));
            }
            if (source.getClockOut() != null) {
                row.put("saida", AttendanceTimeFormat.clock(source.getClockOut()));
            }
            if (source.getScheduledStart() != null && metric == TimeStatusMetricEnum.LATE) {
                row.put("entradaDaEscala", AttendanceTimeFormat.clock(source.getScheduledStart()));
            }
            if (StringUtils.hasText(valueLabel)) {
                row.put(valueLabel, AttendanceTimeFormat.duration(source.getMinutes()));
            }
            if (metric == TimeStatusMetricEnum.ABSENTEEISM) {
                row.put("diasDeFalta", source.getDays());
                row.put("jornadaPrevista", AttendanceTimeFormat.duration(source.getExpectedMinutes()));
                row.put("absenteismo", String.format(Locale.forLanguageTag("pt-BR"), "%.1f%%",
                        source.getPercent() == null ? 0.0 : source.getPercent()));
            } else if (metric == TimeStatusMetricEnum.OVERTIME) {
                row.put("dias", source.getDays());
            }
            rows.add(row);
        }
        payload.put("linhas", rows);
        if (all.size() > MAX_ROWS) {
            payload.put("linhasNaoListadas", all.size() - MAX_ROWS);
        }
        payload.put("orientacao", "Lista do relatório Status dos colaboradores, já em português. Responda com "
                + "estes nomes e números. Lista vazia quer dizer que ninguém está nesta situação. "
                + "Não cite nomes de campos nem códigos internos.");
        return AssistantSkillResult.builder()
                .success(true)
                .contentForModel(writeJson(payload))
                .links(List.of(AssistantDeepLinkDto.builder()
                        .label("Abrir Status dos colaboradores")
                        .href(STATUS_HREF)
                        .build()))
                .build();
    }

    static String metricLabel(TimeStatusMetricEnum metric) {
        return switch (metric) {
            case WORKING -> "Trabalhando";
            case ON_BREAK -> "Em intervalo";
            case LATE -> "Atrasados";
            case IN_OVERTIME -> "Em hora extra";
            case EARLY_LEAVE_TODAY -> "Saída antecipada hoje";
            case AWAY -> "Ausentes hoje";
            case ABSENTEEISM -> "Absenteísmo";
            case OVERTIME -> "Horas além da jornada";
            case OVER_10_HOURS -> "Acima de 10 horas";
            case OVERTIME_OVER_2_HOURS -> "Mais de 2h extras";
            case OVER_6_HOURS_WITHOUT_BREAK -> "6 horas sem pausa";
            case NO_BREAK -> "Sem intervalo";
            case SHORT_BREAK -> "Intervalo menor que 1 hora";
            case SHORT_INTERJOURNEY -> "Interjornada menor que 11h";
            case LATE_ARRIVAL -> "Atrasos";
            case EARLY_LEAVE -> "Saídas antecipadas";
            case MISSING_DAYS -> "Dias sem registro";
            case INCOMPLETE_DAYS -> "Marcações incompletas";
        };
    }

    private static String metricHelp(TimeStatusMetricEnum metric) {
        return switch (metric) {
            case WORKING -> "Quem está com a jornada em andamento neste momento.";
            case ON_BREAK -> "Quem saiu para o intervalo e ainda não voltou.";
            case LATE -> "Quem já deveria ter registrado a entrada (horário da escala mais a tolerância) e ainda não registrou.";
            case IN_OVERTIME -> "Quem está trabalhando além da jornada prevista para hoje.";
            case EARLY_LEAVE_TODAY -> "Quem encerrou a jornada de hoje antes do horário da escala, além da tolerância.";
            case AWAY -> "Quem está de férias, afastado ou com falta registrada hoje.";
            case ABSENTEEISM -> "Percentual de horas de falta (dias sem registro e faltas) sobre a jornada prevista no período.";
            case OVERTIME -> "Horas trabalhadas acima do previsto, no banco de horas ou como hora extra.";
            case OVER_10_HOURS -> "Dias com mais de 10 horas trabalhadas (CLT art. 59).";
            case OVERTIME_OVER_2_HOURS -> "Dias com mais de 2 horas além da jornada (CLT art. 59).";
            case OVER_6_HOURS_WITHOUT_BREAK -> "Blocos de trabalho contínuo acima de 6 horas.";
            case NO_BREAK -> "Jornadas acima de 6 horas sem nenhum intervalo (CLT art. 71).";
            case SHORT_BREAK -> "Jornadas acima de 6 horas com intervalo menor que 1 hora (CLT art. 71).";
            case SHORT_INTERJOURNEY -> "Descanso menor que 11 horas entre duas jornadas (CLT art. 66).";
            case LATE_ARRIVAL -> "Entradas depois do horário da escala, além da tolerância.";
            case EARLY_LEAVE -> "Saídas antes do horário da escala, além da tolerância.";
            case MISSING_DAYS -> "Dias de trabalho sem nenhuma marcação e sem justificativa.";
            case INCOMPLETE_DAYS -> "Dias com entrada, saída ou volta do intervalo faltando.";
        };
    }

    private static String valueLabel(TimeStatusMetricEnum metric) {
        return switch (metric) {
            case WORKING, ON_BREAK -> "trabalhadoHoje";
            case LATE -> "atrasoAteAgora";
            case IN_OVERTIME, OVERTIME_OVER_2_HOURS -> "alemDaJornada";
            case EARLY_LEAVE_TODAY, EARLY_LEAVE -> "antesDoHorario";
            case AWAY -> "";
            case ABSENTEEISM -> "horasDeFalta";
            case OVERTIME -> "horasAlem";
            case OVER_10_HOURS, OVER_6_HOURS_WITHOUT_BREAK, NO_BREAK, INCOMPLETE_DAYS -> "trabalhado";
            case SHORT_BREAK -> "intervalo";
            case SHORT_INTERJOURNEY -> "descanso";
            case LATE_ARRIVAL -> "atraso";
            case MISSING_DAYS -> "jornadaPrevista";
        };
    }

    private static String requestTypeLabel(String type) {
        if (type == null) {
            return "Ajuste";
        }
        return switch (type) {
            case "TIME_ADJUSTMENT" -> "Ajuste de horário";
            case "DAY_ABSENCE_EXCUSE" -> "Abono do dia";
            case "MEDICAL_CERTIFICATE" -> "Atestado";
            case "LEAVE_ABSENCE" -> "Afastamento";
            case "HOUR_BANK" -> "Banco de horas";
            case "OUTSIDE_SCHEDULE" -> "Ponto fora da escala";
            default -> "Outro";
        };
    }

    private static TimeStatusMetricEnum parseMetric(String raw) {
        try {
            return TimeStatusMetricEnum.valueOf(raw);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private AssistantSkillResult denied() {
        return AssistantSkillResult.builder()
                .success(false)
                .directReply(true)
                .contentForModel("Você não tem permissão para consultar o ponto da equipe.")
                .build();
    }

    private static String period(LocalDate start, LocalDate end) {
        if (start != null && start.equals(end)) {
            return AttendanceDayNarrator.fullDate(start);
        }
        return AttendanceDayNarrator.fullDate(start) + " a " + AttendanceDayNarrator.fullDate(end);
    }

    private static String capitalize(String value) {
        return value.isEmpty() ? value : Character.toUpperCase(value.charAt(0)) + value.substring(1);
    }

    private JsonNode readArgs(String argumentsJson) {
        try {
            return objectMapper.readTree(StringUtils.hasText(argumentsJson) ? argumentsJson : "{}");
        } catch (RuntimeException ex) {
            return objectMapper.createObjectNode();
        }
    }

    private static String text(JsonNode node, String field) {
        String value = node.path(field).asString(null);
        return StringUtils.hasText(value) ? Normalizer.normalize(value.trim(), Normalizer.Form.NFC) : "";
    }

    private static LocalDate date(JsonNode node, String field) {
        String value = text(node, field);
        if (value.isEmpty()) {
            return null;
        }
        try {
            return LocalDate.parse(value.length() > 10 ? value.substring(0, 10) : value);
        } catch (DateTimeParseException ex) {
            return null;
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (RuntimeException ex) {
            return "{\"error\":\"serialize_failed\"}";
        }
    }
}
