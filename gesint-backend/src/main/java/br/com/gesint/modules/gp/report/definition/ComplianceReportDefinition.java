package br.com.gesint.modules.gp.report.definition;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.gp.attendance.domain.AttendanceAlertEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayEvaluation;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayLabels;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;

/** Ocorrencias que ferem limites da CLT: jornada, horas extras, intervalo e interjornada. */
@Component
public class ComplianceReportDefinition extends GpReportDefinition<GpReportDefinition.DayEntry> {

    /** Limites legais avaliados, na ordem do relatorio. */
    private static final List<AttendanceAlertEnum> RULES = List.of(
            AttendanceAlertEnum.OVER_10_HOURS,
            AttendanceAlertEnum.OVERTIME_OVER_2_HOURS,
            AttendanceAlertEnum.OVER_6_HOURS_WITHOUT_BREAK,
            AttendanceAlertEnum.NO_BREAK,
            AttendanceAlertEnum.SHORT_BREAK,
            AttendanceAlertEnum.SHORT_INTERJOURNEY);

    public ComplianceReportDefinition(AttendanceEvaluationService evaluationService) {
        super(evaluationService, "compliance", "attendance:read");
    }

    @Override
    public String title() {
        return "Conformidade com a CLT";
    }

    @Override
    protected String slug() {
        return "conformidade-clt";
    }

    @Override
    protected String description() {
        return "Limites de jornada, horas extras, intervalo e descanso";
    }

    @Override
    @Transactional(readOnly = true)
    public List<DayEntry> load(ReportFilterDto filter) {
        return days(evaluate(filter), day -> RULES.stream().anyMatch(day::hasAlert));
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<DayEntry> rows) {
        Map<AttendanceAlertEnum, Long> counts = new EnumMap<>(AttendanceAlertEnum.class);
        List<Row> detail = new ArrayList<>();
        for (DayEntry entry : rows) {
            AttendanceDayEvaluation day = entry.day();
            for (AttendanceAlertEnum rule : RULES) {
                if (!day.hasAlert(rule)) {
                    continue;
                }
                counts.merge(rule, 1L, Long::sum);
                detail.add(Row.of(
                        Cell.of(ReportFormat.day(day.getDate())),
                        Cell.muted(ReportFormat.weekday(day.getDate())),
                        collaborator(entry.who()),
                        Cell.strong(AttendanceDayLabels.alertTitle(rule), ReportTone.ERROR),
                        Cell.of(evidence(rule, day)),
                        Cell.muted(legalBasis(rule))));
            }
        }
        List<Kpi> kpis = RULES.stream()
                .map(rule -> {
                    long count = counts.getOrDefault(rule, 0L);
                    return new Kpi(AttendanceDayLabels.alertTitle(rule), String.valueOf(count), ReportTone.forCount(count, ReportTone.ERROR));
                })
                .toList();
        long people = rows.stream().map(e -> e.who().getCollaboratorId()).distinct().count();
        return start(filter)
                .landscape()
                .kpis(kpis)
                .section("Ocorrências", people + (people == 1 ? " colaborador envolvido" : " colaboradores envolvidos"))
                .table(
                        List.of(
                                Column.left("Data", 0.55f),
                                Column.left("Dia", 0.4f),
                                Column.left("Colaborador", 2f),
                                Column.left("Ocorrência", 1.7f),
                                Column.left("Evidência", 1.9f),
                                Column.left("Base legal", 1.2f)),
                        detail,
                        "Nenhuma ocorrência fora dos limites da CLT no período.")
                .note("Relatório de apoio à gestão: confirme cada ocorrência com o espelho do colaborador e com a "
                        + "convenção coletiva aplicável, que pode prever regras diferentes.");
    }

    private static String evidence(AttendanceAlertEnum rule, AttendanceDayEvaluation day) {
        return switch (rule) {
            case OVER_10_HOURS -> "Trabalhado " + AttendanceTimeFormat.duration(day.getWorkedMinutes());
            case OVERTIME_OVER_2_HOURS -> "Excedente " + AttendanceTimeFormat.duration(
                    Math.max(day.getWorkedMinutes() - day.getExpectedMinutes(), 0));
            case OVER_6_HOURS_WITHOUT_BREAK, NO_BREAK -> "Trabalhado " + AttendanceTimeFormat.duration(day.getWorkedMinutes())
                    + " sem intervalo registrado";
            case SHORT_BREAK -> "Intervalo de " + AttendanceTimeFormat.duration(day.getBreakMinutes());
            case SHORT_INTERJOURNEY -> day.getRestBeforeMinutes() != null
                    ? "Descanso de " + AttendanceTimeFormat.duration(day.getRestBeforeMinutes())
                    : "Descanso menor que 11h";
            default -> "";
        };
    }

    private static String legalBasis(AttendanceAlertEnum rule) {
        return switch (rule) {
            case OVER_10_HOURS, OVERTIME_OVER_2_HOURS -> "CLT, art. 59";
            case OVER_6_HOURS_WITHOUT_BREAK, NO_BREAK, SHORT_BREAK -> "CLT, art. 71";
            case SHORT_INTERJOURNEY -> "CLT, art. 66";
            default -> "";
        };
    }
}
