package br.com.gesint.modules.gp.report.definition;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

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
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayLabels;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;

/** Horas alem da jornada: pagas como extra ou creditadas no banco, por dia e por colaborador. */
@Component
public class OvertimeReportDefinition extends GpReportDefinition<GpReportDefinition.DayEntry> {

    public OvertimeReportDefinition(AttendanceEvaluationService evaluationService) {
        super(evaluationService, "overtime", "attendance:read");
    }

    @Override
    public String title() {
        return "Horas extras";
    }

    @Override
    protected String slug() {
        return "horas-extras";
    }

    @Override
    protected String description() {
        return "Horas além da jornada, pagas ou creditadas no banco";
    }

    @Override
    @Transactional(readOnly = true)
    public List<DayEntry> load(ReportFilterDto filter) {
        return days(evaluate(filter), day -> day.getOvertimeMinutes() > 0 || day.getHourBankMinutes() > 0);
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<DayEntry> rows) {
        int paid = rows.stream().mapToInt(entry -> entry.day().getOvertimeMinutes()).sum();
        int banked = rows.stream().mapToInt(entry -> Math.max(entry.day().getHourBankMinutes(), 0)).sum();
        long overLimit = rows.stream().filter(entry -> entry.day().hasAlert(AttendanceAlertEnum.OVERTIME_OVER_2_HOURS)).count();

        Map<UUID, int[]> byCollaborator = new LinkedHashMap<>();
        Map<UUID, DayEntry> names = new LinkedHashMap<>();
        for (DayEntry entry : rows) {
            int[] totals = byCollaborator.computeIfAbsent(entry.who().getCollaboratorId(), id -> new int[3]);
            totals[0]++;
            totals[1] += entry.day().getOvertimeMinutes();
            totals[2] += Math.max(entry.day().getHourBankMinutes(), 0);
            names.putIfAbsent(entry.who().getCollaboratorId(), entry);
        }
        List<Row> summary = new ArrayList<>();
        names.values().stream()
                .sorted((a, b) -> a.who().getCollaboratorName().compareToIgnoreCase(b.who().getCollaboratorName()))
                .forEach(entry -> {
                    int[] totals = byCollaborator.get(entry.who().getCollaboratorId());
                    summary.add(Row.of(
                            collaborator(entry.who()),
                            Cell.of(String.valueOf(totals[0])),
                            Cell.strong(AttendanceTimeFormat.duration(totals[1]), ReportTone.DEFAULT),
                            Cell.strong(AttendanceTimeFormat.signed(totals[2]), ReportTone.forBalance(totals[2])),
                            Cell.strong(AttendanceTimeFormat.duration(totals[1] + totals[2]), ReportTone.PRIMARY)));
                });

        List<Row> detail = rows.stream()
                .map(entry -> Row.of(
                        Cell.of(ReportFormat.day(entry.day().getDate())),
                        Cell.muted(ReportFormat.weekday(entry.day().getDate())),
                        collaborator(entry.who()),
                        Cell.muted(AttendanceTimeFormat.duration(entry.day().getExpectedMinutes())),
                        Cell.of(AttendanceTimeFormat.duration(entry.day().getWorkedMinutes())),
                        Cell.strong(entry.day().getOvertimeMinutes() > 0
                                ? AttendanceTimeFormat.duration(entry.day().getOvertimeMinutes()) : "-", ReportTone.DEFAULT),
                        Cell.strong(entry.day().getHourBankMinutes() > 0
                                ? AttendanceTimeFormat.signed(entry.day().getHourBankMinutes()) : "-", ReportTone.SUCCESS),
                        Cell.muted(AttendanceDayLabels.alerts(
                                entry.day().getAlerts().stream().map(Enum::name).sorted().toList(),
                                entry.day().getLateMinutes(), entry.day().getEarlyLeaveMinutes()))))
                .toList();

        return start(filter)
                .kpis(
                        Kpi.of("Extras pagas", AttendanceTimeFormat.duration(paid)),
                        new Kpi("Crédito no banco", AttendanceTimeFormat.signed(banked), ReportTone.forBalance(banked)),
                        Kpi.of("Dias com excedente", String.valueOf(rows.size())),
                        new Kpi("Dias acima de 2h extras", String.valueOf(overLimit),
                                ReportTone.forCount(overLimit, ReportTone.ERROR)))
                .section("Por colaborador", null)
                .table(
                        List.of(
                                Column.left("Colaborador", 2.4f),
                                Column.center("Dias", 0.6f),
                                Column.right("Extras pagas", 1f),
                                Column.right("Crédito no banco", 1f),
                                Column.right("Total excedente", 1f)),
                        summary,
                        "Nenhuma hora além da jornada no período.")
                .section("Por dia", null)
                .table(
                        List.of(
                                Column.left("Data", 0.6f),
                                Column.left("Dia", 0.45f),
                                Column.left("Colaborador", 2f),
                                Column.right("Previsto", 0.75f),
                                Column.right("Trabalhado", 0.8f),
                                Column.right("Extra paga", 0.8f),
                                Column.right("Banco", 0.7f),
                                Column.left("Alertas", 1.4f)),
                        detail,
                        "Nenhuma hora além da jornada no período.")
                .note("A CLT limita as horas extras a 2 por dia (art. 59). O destino do excedente (pagamento ou banco "
                        + "de horas) segue a configuração do ponto e a decisão na aprovação do ajuste.");
    }
}
