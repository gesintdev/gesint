package br.com.gesint.modules.gp.report.definition;

import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.modules.gp.timesheet.dto.TimesheetResponseDto;
import br.com.gesint.modules.gp.timesheet.pdf.TimesheetDocumentBuilder;
import br.com.gesint.modules.gp.timesheet.service.ITimesheetService;

/** Espelhos de ponto de toda a equipe (ou de um colaborador) num unico PDF, um por pagina. */
@Component
public class TimesheetBatchReportDefinition extends GpReportDefinition<TimesheetResponseDto.Detail> {

    private final ITimesheetService timesheetService;

    public TimesheetBatchReportDefinition(AttendanceEvaluationService evaluationService, ITimesheetService timesheetService) {
        super(evaluationService, "timesheets", "timesheet:export");
        this.timesheetService = timesheetService;
    }

    @Override
    public String title() {
        return TimesheetDocumentBuilder.TITLE;
    }

    @Override
    protected String slug() {
        return "espelhos-de-ponto";
    }

    @Override
    protected String description() {
        return "Espelho por colaborador";
    }

    @Override
    @Transactional(readOnly = true)
    public List<TimesheetResponseDto.Detail> load(ReportFilterDto filter) {
        return timesheetService.details(filter.getStartDate(), filter.getEndDate(), only(filter));
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<TimesheetResponseDto.Detail> rows) {
        return TimesheetDocumentBuilder.batch(
                rows, rows.stream().map(detail -> evaluationService.companyFor(detail.getCollaboratorId())).toList());
    }
}
