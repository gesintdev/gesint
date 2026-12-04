package br.com.gesint.modules.root.assistant.skill;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.llm.LlmTool;
import br.com.gesint.core.security.AuthorityWildcards;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayEvaluation;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayStatusEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.attendance.domain.CollaboratorPeriodEvaluation;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.modules.gp.settings.dto.TimeTrackingSettings;
import br.com.gesint.modules.gp.timesheet.service.ITimesheetService;
import br.com.gesint.modules.rh.person.collaborators.people.dto.CollaboratorPickerDiagnosis;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.service.ICollaboratorService;
import br.com.gesint.modules.root.assistant.activity.AssistantActivity;
import br.com.gesint.modules.root.assistant.dto.AssistantDeepLinkDto;
import br.com.gesint.modules.root.repository.AppUserRepository;

/**
 * Ponto de um colaborador no período, com a mesma apuração das telas do GP: situação de cada dia,
 * saldo, alertas da CLT, banco acumulado e espelho. Só leitura.
 */
@Component
public class ConsultCollaboratorAttendanceSkill implements AssistantSkill {

    private static final Logger log = LoggerFactory.getLogger(ConsultCollaboratorAttendanceSkill.class);
    private static final String ATTENDANCE_HREF = "/attendance";
    private static final int MAX_PERIOD_DAYS = 93;
    private static final int ALL_DAYS_UP_TO = 7;
    private static final int MAX_LISTED_DAYS = 40;
    private static final Set<String> SELF = Set.of("eu", "meu", "minha", "mim", "meu ponto", "minhas horas");

    private final AttendanceEvaluationService evaluationService;
    private final ITimesheetService timesheetService;
    private final ICollaboratorService collaboratorService;
    private final AppUserRepository appUserRepository;
    private final ObjectMapper objectMapper;

    public ConsultCollaboratorAttendanceSkill(
            AttendanceEvaluationService evaluationService,
            ITimesheetService timesheetService,
            ICollaboratorService collaboratorService,
            AppUserRepository appUserRepository,
            ObjectMapper objectMapper) {
        this.evaluationService = evaluationService;
        this.timesheetService = timesheetService;
        this.collaboratorService = collaboratorService;
        this.appUserRepository = appUserRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    public String name() {
        return "consult_collaborator_attendance";
    }

    @Override
    public LlmTool toolDefinition() {
        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put("nameQuery", Map.of(
                "type", "string",
                "description", "Nome do colaborador. Vazio quando o usuário pergunta do próprio ponto (meu saldo, minhas horas)."));
        properties.put("from", Map.of(
                "type", "string",
                "description", "Primeiro dia no formato AAAA-MM-DD. Sem ele, o dia 1 do mês da data final."));
        properties.put("to", Map.of(
                "type", "string",
                "description", "Último dia no formato AAAA-MM-DD. Sem ele, hoje. Para um dia só, repita a data em from e to."));
        return LlmTool.builder()
                .name(name())
                .description(
                        "Consulta o ponto de um colaborador (ou do próprio usuário) no período, com a mesma apuração "
                                + "da Gestão de Ponto: situação e explicação de cada dia, marcações, previsto, "
                                + "trabalhado, saldo, alertas da CLT, pendências, banco de horas acumulado e espelho. "
                                + "Use para 'por que o banco de fulano está negativo', 'quantas horas ele fez', "
                                + "'por que o dia 3 ficou incompleto', 'meu saldo'. Só leitura.")
                .parameters(Map.of("type", "object", "properties", properties, "required", List.of()))
                .build();
    }

    @Override
    public AssistantSkillResult execute(String argumentsJson) {
        JsonNode args = readArgs(argumentsJson);
        String nameQuery = text(args, "nameQuery");
        AssistantActivity.report(StringUtils.hasText(nameQuery) && !isSelf(nameQuery)
                ? "Consultando o ponto de " + nameQuery + "..."
                : "Consultando o seu ponto...");
        try {
            Target target = resolveTarget(nameQuery);
            if (target.reply() != null) {
                return reply(target.reply(), target.linkLabel(), target.href());
            }
            return consult(target, args);
        } catch (AccessDeniedException ex) {
            return reply("Você não tem permissão para consultar o ponto.", null, null);
        } catch (RuntimeException ex) {
            log.warn("Collaborator attendance consult failed: {}", ex.getMessage());
            return reply("Não consegui consultar o ponto agora.", null, null);
        }
    }

    private AssistantSkillResult consult(Target target, JsonNode args) {
        LocalDate today = evaluationService.today();
        LocalDate to = date(args, "to", today);
        LocalDate from = date(args, "from", to.withDayOfMonth(1));
        if (from.isAfter(to)) {
            LocalDate swap = from;
            from = to;
            to = swap;
        }
        boolean clamped = ChronoUnit.DAYS.between(from, to) >= MAX_PERIOD_DAYS;
        if (clamped) {
            from = to.minusDays(MAX_PERIOD_DAYS - 1L);
        }

        TimeTrackingSettings settings = evaluationService.settings();
        CollaboratorPeriodEvaluation evaluation = evaluationService
                .evaluate(from, to, List.of(target.collaboratorId()), settings)
                .stream()
                .findFirst()
                .orElse(null);
        if (evaluation == null) {
            if (target.self() && linkedToSystemAdmin(target.collaboratorId())) {
                return reply("Seu usuário é o administrador do sistema. Esse vínculo fica de fora do quadro do ponto, "
                        + "então não há ponto seu para consultar. Se quer ver o ponto de outra pessoa, me diga o nome.",
                        null, null);
            }
            String who = target.self() ? "Seu cadastro" : "**" + target.name() + "**";
            return reply(who + " não está no quadro do ponto. Só entra quem tem admissão concluída, está ativo e "
                    + "não foi desligado.", null, null);
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("colaborador", evaluation.getCollaboratorName());
        payload.put("consultaDoProprioUsuario", target.self());
        putIfText(payload, "cargo", evaluation.getJobTitle());
        putIfText(payload, "departamento", evaluation.getDepartmentName());
        payload.put("escala", StringUtils.hasText(evaluation.getWorkScheduleName())
                ? evaluation.getWorkScheduleName()
                : "Sem escala vinculada: a jornada prevista vem da carga horária da admissão nos dias úteis");
        if (evaluation.getAdmissionDate() != null) {
            payload.put("admissao", AttendanceDayNarrator.fullDate(evaluation.getAdmissionDate()));
        }
        payload.put("periodo", AttendanceDayNarrator.fullDate(from) + " a " + AttendanceDayNarrator.fullDate(to)
                + (clamped ? " (limitado aos últimos " + MAX_PERIOD_DAYS + " dias)" : ""));
        payload.put("regras", rules(settings));
        payload.put("totais", totals(evaluation, settings));

        if (settings.isHourBankEnabled()) {
            int balance = evaluationService.hourBankBalanceUntil(to, List.of(target.collaboratorId()))
                    .getOrDefault(target.collaboratorId(), 0);
            payload.put("bancoDeHorasAcumulado", AttendanceTimeFormat.signed(balance) + " até "
                    + AttendanceDayNarrator.fullDate(to) + ", somando desde "
                    + AttendanceDayNarrator.fullDate(settings.getHourBankStartDate()));
        }
        if (hasAuthority("timesheet:read")) {
            boolean closed = timesheetService.isClosed(target.collaboratorId(), from)
                    || timesheetService.isClosed(target.collaboratorId(), to);
            payload.put("espelho", closed
                    ? "Fechado: as marcações do período estão travadas até reabrir com motivo"
                    : "Aberto: as marcações ainda podem ser ajustadas");
        }

        List<AttendanceDayEvaluation> visible = evaluation.getDays().stream()
                .filter(day -> day.getStatus() != AttendanceDayStatusEnum.NOT_EMPLOYED)
                .toList();
        boolean everyDay = visible.size() <= ALL_DAYS_UP_TO;
        List<AttendanceDayEvaluation> listed = visible.stream()
                .filter(day -> everyDay || AttendanceDayNarrator.isNotable(day))
                .limit(MAX_LISTED_DAYS)
                .toList();
        List<Map<String, Object>> days = new ArrayList<>();
        for (AttendanceDayEvaluation day : listed) {
            days.add(dayRow(day, settings.getToleranceMinutes()));
        }
        payload.put("dias", days);
        int omitted = visible.size() - listed.size();
        if (omitted > 0) {
            payload.put("diasNaoListados", omitted + " dias sem pendência, alerta nem saldo (completos dentro da "
                    + "tolerância, folgas, férias ou afastamentos), ou além do limite de " + MAX_LISTED_DAYS + " dias");
        }
        payload.put("orientacao",
                "Responda com estes números e explicações, já em português. Mostre horas no formato 08h23 e saldo "
                        + "com sinal (+08h23 / -08h23). Para corrigir, o caminho é Gestão de Ponto > Controle de "
                        + "ponto > Histórico de ponto do colaborador, ou pedir ajuste pelo Gesint Tick. "
                        + "Não cite nomes de campos nem códigos internos.");

        List<AssistantDeepLinkDto> links = hasAuthority("attendance:read")
                ? List.of(AssistantDeepLinkDto.builder().label("Abrir Controle de ponto").href(ATTENDANCE_HREF).build())
                : List.of();
        return AssistantSkillResult.builder()
                .success(true)
                .contentForModel(writeJson(payload))
                .links(links)
                .build();
    }

    private static Map<String, Object> rules(TimeTrackingSettings settings) {
        Map<String, Object> rules = new LinkedHashMap<>();
        rules.put("tolerancia", settings.getToleranceMinutes() + " min por dia");
        String destination;
        if (settings.isHourBankEnabled()) {
            destination = "Banco de horas: diferença positiva é crédito e negativa é débito"
                    + (settings.isOvertimeEnabled()
                            ? "; só vira hora extra o ponto fora da escala aprovado como Hora extra"
                            : "");
        } else if (settings.isOvertimeEnabled()) {
            destination = "Sem banco de horas: diferença positiva é hora extra e negativa é falta de horas";
        } else {
            destination = "Sem banco de horas e sem hora extra paga: a falta de horas fica registrada";
        }
        rules.put("destinoDoSaldo", destination);
        return rules;
    }

    private static Map<String, Object> totals(CollaboratorPeriodEvaluation evaluation, TimeTrackingSettings settings) {
        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("previsto", AttendanceTimeFormat.duration(evaluation.sumExpected()));
        totals.put("trabalhado", AttendanceTimeFormat.duration(evaluation.sumWorked()));
        if (settings.isHourBankEnabled()) {
            totals.put("bancoNoPeriodo", AttendanceTimeFormat.signed(evaluation.sumHourBank()));
        }
        if (settings.isOvertimeEnabled() || evaluation.sumOvertime() > 0) {
            totals.put("horasExtras", AttendanceTimeFormat.duration(evaluation.sumOvertime()));
        }
        if (evaluation.sumDebit() > 0) {
            totals.put("faltaDeHoras", AttendanceTimeFormat.duration(evaluation.sumDebit()));
        }
        totals.put("diasComPendencia", evaluation.pendingDays());
        totals.put("diasSemRegistro", evaluation.countStatus(AttendanceDayStatusEnum.MISSING));
        totals.put("diasIncompletos", evaluation.countStatus(AttendanceDayStatusEnum.INCOMPLETE));
        totals.put("faltasInjustificadas", evaluation.countStatus(AttendanceDayStatusEnum.UNJUSTIFIED_ABSENCE));
        totals.put("diasDeFerias", evaluation.countStatus(AttendanceDayStatusEnum.VACATION));
        totals.put("diasAfastado", evaluation.countStatus(AttendanceDayStatusEnum.LEAVE));
        long withAlert = evaluation.getDays().stream()
                .filter(day -> day.getAlerts() != null && !day.getAlerts().isEmpty())
                .count();
        totals.put("diasComAlerta", withAlert);
        return totals;
    }

    private static Map<String, Object> dayRow(AttendanceDayEvaluation day, int tolerance) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("dia", AttendanceDayNarrator.dayLabel(day.getDate()));
        row.put("situacao", AttendanceDayNarrator.statusLabel(day.getStatus()));
        row.put("explicacao", AttendanceDayNarrator.explain(day, tolerance));
        row.put("marcacoes", AttendanceDayNarrator.punches(day));
        if (day.getExpectedMinutes() > 0 || day.getWorkedMinutes() > 0) {
            row.put("previsto", AttendanceTimeFormat.duration(day.getExpectedMinutes()));
            row.put("trabalhado", AttendanceTimeFormat.duration(day.getWorkedMinutes()));
        }
        String balance = AttendanceDayNarrator.balance(day);
        if (!balance.isEmpty()) {
            row.put("saldo", balance);
        }
        List<String> alerts = AttendanceDayNarrator.alerts(day);
        if (!alerts.isEmpty()) {
            row.put("alertas", alerts);
        }
        if (day.isPending()) {
            row.put("pendente", "Sim");
        }
        return row;
    }

    private Target resolveTarget(String nameQuery) {
        if (!StringUtils.hasText(nameQuery) || isSelf(nameQuery)) {
            UUID collaboratorId = currentCollaboratorId();
            if (collaboratorId == null) {
                return Target.message("Seu usuário não está vinculado a um colaborador, então não há ponto seu para "
                        + "consultar. Se quer ver o ponto de outra pessoa, me diga o nome.");
            }
            return new Target(collaboratorId, null, true, null, null, null);
        }
        if (!hasAuthority("attendance:read")) {
            return Target.message("Você não tem permissão para consultar o ponto de outras pessoas. "
                    + "Posso consultar o seu, se quiser.");
        }
        String query = nameQuery.trim();
        if (query.length() < 2) {
            return Target.message("Me diga o nome do colaborador.");
        }
        String folded = fold(query);
        List<Collaborator> roster = evaluationService.roster(null);
        List<Collaborator> found = roster.stream()
                .filter(person -> fold(person.getFullName()).contains(folded)
                        || fold(person.getSocialName()).contains(folded))
                .toList();
        List<Collaborator> exact = found.stream()
                .filter(person -> fold(person.getFullName()).equals(folded) || fold(person.getSocialName()).equals(folded))
                .toList();
        List<Collaborator> matches = exact.isEmpty() ? found : exact;
        if (matches.isEmpty()) {
            CollaboratorPickerDiagnosis diagnosis = collaboratorService.explainAttendancePicker(query);
            if (diagnosis != null && StringUtils.hasText(diagnosis.text())) {
                return new Target(null, null, false, diagnosis.text(), diagnosis.linkLabel(), diagnosis.href());
            }
            return Target.message("Não encontrei **" + query + "** no quadro do ponto.");
        }
        if (matches.size() > 1) {
            String names = matches.stream()
                    .limit(8)
                    .map(person -> "**" + AttendanceEvaluationService.displayName(person) + "**")
                    .reduce((left, right) -> left + ", " + right)
                    .orElse(query);
            return Target.message("Encontrei mais de uma pessoa para **" + query + "** no ponto: " + names
                    + ". Qual delas?");
        }
        Collaborator person = matches.getFirst();
        return new Target(person.getId(), AttendanceEvaluationService.displayName(person), false, null, null, null);
    }

    private boolean linkedToSystemAdmin(UUID collaboratorId) {
        return collaboratorId != null
                && appUserRepository.findCollaboratorIdsLinkedToSystemAdmin(StatusEnum.DELETED).contains(collaboratorId);
    }

    private UUID currentCollaboratorId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UUID userId)) {
            return null;
        }
        return appUserRepository.findByIdAndStatusNot(userId, StatusEnum.DELETED)
                .map(user -> user.getCollaboratorId())
                .orElse(null);
    }

    private static boolean isSelf(String nameQuery) {
        return SELF.contains(fold(nameQuery));
    }

    private static boolean hasAuthority(String authority) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && AuthorityWildcards.allows(authentication.getAuthorities(), authority);
    }

    private AssistantSkillResult reply(String text, String linkLabel, String href) {
        AssistantSkillResult.AssistantSkillResultBuilder builder = AssistantSkillResult.builder()
                .success(true)
                .directReply(true)
                .contentForModel(text);
        if (StringUtils.hasText(linkLabel) && StringUtils.hasText(href)) {
            builder.links(List.of(AssistantDeepLinkDto.builder().label(linkLabel).href(href).build()));
        }
        return builder.build();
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
        return StringUtils.hasText(value) ? value.trim() : "";
    }

    private static LocalDate date(JsonNode node, String field, LocalDate fallback) {
        String value = text(node, field);
        if (value.isEmpty()) {
            return fallback;
        }
        try {
            return LocalDate.parse(value.length() > 10 ? value.substring(0, 10) : value);
        } catch (DateTimeParseException ex) {
            return fallback;
        }
    }

    private static void putIfText(Map<String, Object> payload, String key, String value) {
        if (StringUtils.hasText(value)) {
            payload.put(key, value.trim());
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (RuntimeException ex) {
            return "{\"error\":\"serialize_failed\"}";
        }
    }

    private static String fold(String value) {
        if (!StringUtils.hasText(value)) {
            return "";
        }
        String withoutMarks = Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return withoutMarks.toLowerCase(Locale.ROOT).trim();
    }

    private record Target(
            UUID collaboratorId, String name, boolean self, String reply, String linkLabel, String href) {

        static Target message(String text) {
            return new Target(null, null, false, text, null, null);
        }
    }
}
