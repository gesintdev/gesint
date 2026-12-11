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
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.modules.gp.timesheet.dto.TimesheetResponseDto;
import br.com.gesint.modules.gp.timesheet.service.ITimesheetService;

/** Situacao do fechamento dos espelhos no periodo: quem ja fechou e o que impede os demais. */
@Component
public class TimesheetClosingReportDefinition extends GpReportDefinition<TimesheetResponseDto.Row> {

    private final ITimesheetService timesheetService;

    public TimesheetClosingReportDefinition(AttendanceEvaluationService evaluationService, ITimesheetService timesheetService) {
        super(evaluationService, "timesheet-closing", "timesheet:read");
        this.timesheetService = timesheetService;
    }

    @Override
    public String title() {
        return "Fechamento do ponto";
    }

    @Override
    protected String slug() {
        return "fechamento-do-ponto";
    }

    @Override
    protected String description() {
        return "Situação dos espelhos no período";
    }

    @Override
    @Transactional(readOnly = true)
    public List<TimesheetResponseDto.Row> load(ReportFilterDto filter) {
        return timesheetService.list(filter.getStartDate(), filter.getEndDate()).getRows().stream()
                .filter(row -> filter.getCollaboratorId() == null || filter.getCollaboratorId().equals(row.getCollaboratorId()))
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<TimesheetResponseDto.Row> rows) {
        long closed = rows.stream().filter(TimesheetClosingReportDefinition::isClosed).count();
        long blocked = rows.stream().filter(row -> !isClosed(row) && row.getPendingCount() > 0).count();
        return start(filter)
                .kpis(
                        new Kpi("Fechados", String.valueOf(closed), ReportTone.SUCCESS),
                        new Kpi("Em aberto", String.valueOf(rows.size() - closed),
                                rows.size() - closed > 0 ? ReportTone.WARNING : ReportTone.SUCCESS),
                        new Kpi("Abertos com pendência", String.valueOf(blocked), ReportTone.forCount(blocked, ReportTone.ERROR)),
                        Kpi.of("Colaboradores", String.valueOf(rows.size())))
                .table(
                        List.of(
                                Column.left("Colaborador", 2.2f),
                                Column.left("Escala", 1.4f),
                                Column.right("Trabalhado", 0.8f),
                                Column.center("Pendências", 0.8f),
                                Column.left("Situação", 0.8f),
                                Column.left("Fechado em", 1.2f)),
                        rows.stream()
                                .map(row -> Row.of(
                                        collaborator(row.getCollaboratorName(), null),
                                        Cell.muted(ReportFormat.orDash(row.getWorkScheduleName())),
                                        Cell.of(AttendanceTimeFormat.duration(row.getWorkedMinutes())),
                                        Cell.strong(String.valueOf(row.getPendingCount()),
                                                row.getPendingCount() > 0 ? ReportTone.WARNING : ReportTone.MUTED),
                                        isClosed(row) ? Cell.strong("Fechado", ReportTone.SUCCESS) : Cell.strong("Aberto", ReportTone.WARNING),
                                        Cell.muted(isClosed(row) ? ReportFormat.dateTime(row.getClosedAt()) : "-")))
                                .toList(),
                        "Nenhum colaborador com apuração no período.")
                .note("O fechamento vale para o período exato do filtro. Espelhos com pendência não podem ser fechados "
                        + "até que as marcações sejam tratadas.");
    }

    private static boolean isClosed(TimesheetResponseDto.Row row) {
        return "CLOSED".equals(row.getClosingStatus());
    }
}
