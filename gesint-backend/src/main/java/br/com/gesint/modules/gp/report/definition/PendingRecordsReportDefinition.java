package br.com.gesint.modules.gp.report.definition;

import java.util.List;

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
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayStatusEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;

/** Dias a tratar antes do fechamento: sem registro, marcacao incompleta ou ajuste aguardando. */
@Component
public class PendingRecordsReportDefinition extends GpReportDefinition<GpReportDefinition.DayEntry> {

    public PendingRecordsReportDefinition(AttendanceEvaluationService evaluationService) {
        super(evaluationService, "pending-records", "attendance:read");
    }

    @Override
    public String title() {
        return "Marcações pendentes";
    }

    @Override
    protected String slug() {
        return "marcacoes-pendentes";
    }

    @Override
    protected String description() {
        return "Dias a tratar antes do fechamento do ponto";
    }

    @Override
    @Transactional(readOnly = true)
    public List<DayEntry> load(ReportFilterDto filter) {
        return days(evaluate(filter), AttendanceDayEvaluation::isPending);
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<DayEntry> rows) {
        long missing = rows.stream().filter(e -> e.day().getStatus() == AttendanceDayStatusEnum.MISSING).count();
        long incomplete = rows.stream().filter(e -> e.day().getStatus() == AttendanceDayStatusEnum.INCOMPLETE).count();
        long requests = rows.stream().filter(e -> e.day().hasAlert(AttendanceAlertEnum.PENDING_REQUEST)).count();
        long people = rows.stream().map(e -> e.who().getCollaboratorId()).distinct().count();
        return start(filter)
                .kpis(
                        new Kpi("Dias pendentes", String.valueOf(rows.size()), ReportTone.forCount(rows.size(), ReportTone.WARNING)),
                        Kpi.of("Colaboradores", String.valueOf(people)),
                        new Kpi("Sem registro", String.valueOf(missing), ReportTone.forCount(missing, ReportTone.ERROR)),
                        new Kpi("Incompletos", String.valueOf(incomplete), ReportTone.forCount(incomplete, ReportTone.WARNING)),
                        new Kpi("Ajustes aguardando", String.valueOf(requests), ReportTone.forCount(requests, ReportTone.INFO)))
                .table(
                        List.of(
                                Column.left("Data", 0.6f),
                                Column.left("Dia", 0.45f),
                                Column.left("Colaborador", 2f),
                                Column.center("Entrada", 0.65f),
                                Column.center("Intervalo", 1.1f),
                                Column.center("Saída", 0.65f),
                                Column.left("Pendência", 1.5f),
                                Column.left("O que fazer", 1.8f)),
                        rows.stream().map(PendingRecordsReportDefinition::row).toList(),
                        "Nenhuma pendência no período. O ponto está pronto para o fechamento.");
    }

    private static Row row(DayEntry entry) {
        AttendanceDayEvaluation day = entry.day();
        String situation = AttendanceDayLabels.situation(day.getStatus().name(), day.getWorkedMinutes(),
                day.getOccurrenceType(), day.getOccurrenceOrigin());
        String interval = day.getBreakStart() != null || day.getBreakEnd() != null
                ? AttendanceTimeFormat.clock(day.getBreakStart()) + " – " + AttendanceTimeFormat.clock(day.getBreakEnd())
                : "";
        return Row.of(
                Cell.of(ReportFormat.day(day.getDate())),
                Cell.muted(ReportFormat.weekday(day.getDate())),
                collaborator(entry.who()),
                Cell.of(AttendanceTimeFormat.clock(day.getClockIn())),
                Cell.of(interval),
                Cell.of(AttendanceTimeFormat.clock(day.getClockOut())),
                Cell.strong(situation != null ? situation : "Ajuste pendente",
                        situation != null ? AttendanceDayLabels.situationTone(day.getStatus().name(), day.getWorkedMinutes()) : ReportTone.INFO),
                Cell.muted(action(day)));
    }

    private static String action(AttendanceDayEvaluation day) {
        if (day.hasAlert(AttendanceAlertEnum.PENDING_REQUEST)) {
            return "Analisar a solicitação de ajuste";
        }
        return day.getStatus() == AttendanceDayStatusEnum.MISSING
                ? "Lançar as marcações ou registrar a ausência"
                : "Completar as marcações do dia";
    }
}
