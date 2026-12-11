package br.com.gesint.modules.gp.report.definition;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.gp.attendance.domain.AttendanceAlertEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayEvaluation;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.attendance.domain.CollaboratorPeriodEvaluation;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;

/** Totais da apuracao por colaborador: previsto, trabalhado, extras, banco, faltas e pendencias. */
@Component
public class AttendanceSummaryReportDefinition extends GpReportDefinition<CollaboratorPeriodEvaluation> {

    public AttendanceSummaryReportDefinition(AttendanceEvaluationService evaluationService) {
        super(evaluationService, "attendance-summary", "attendance:read");
    }

    @Override
    public String title() {
        return "Resumo da apuração";
    }

    @Override
    protected String slug() {
        return "resumo-apuracao";
    }

    @Override
    protected String description() {
        return "Totais de jornada por colaborador";
    }

    @Override
    @Transactional(readOnly = true)
    public List<CollaboratorPeriodEvaluation> load(ReportFilterDto filter) {
        return evaluate(filter);
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<CollaboratorPeriodEvaluation> rows) {
        boolean bank = evaluationService.settings().isHourBankEnabled();
        int expected = rows.stream().mapToInt(CollaboratorPeriodEvaluation::sumExpected).sum();
        int worked = rows.stream().mapToInt(CollaboratorPeriodEvaluation::sumWorked).sum();
        int overtime = rows.stream().mapToInt(CollaboratorPeriodEvaluation::sumOvertime).sum();
        int hourBank = rows.stream().mapToInt(CollaboratorPeriodEvaluation::sumHourBank).sum();
        long pending = rows.stream().mapToLong(CollaboratorPeriodEvaluation::pendingDays).sum();

        List<Kpi> kpis = new ArrayList<>(List.of(
                Kpi.of("Colaboradores", String.valueOf(rows.size())),
                Kpi.of("Jornada prevista", AttendanceTimeFormat.duration(expected)),
                Kpi.of("Horas trabalhadas", AttendanceTimeFormat.duration(worked)),
                Kpi.of("Horas extras", AttendanceTimeFormat.duration(overtime))));
        if (bank) {
            kpis.add(new Kpi("Banco no período", AttendanceTimeFormat.signed(hourBank), ReportTone.forBalance(hourBank)));
        }
        kpis.add(new Kpi("Dias pendentes", String.valueOf(pending), ReportTone.forCount(pending, ReportTone.WARNING)));

        List<Column> columns = new ArrayList<>(List.of(
                Column.left("Colaborador", 2.2f),
                Column.left("Escala", 1.5f),
                Column.right("Previsto", 0.85f),
                Column.right("Trabalhado", 0.9f),
                Column.right("Extras", 0.8f)));
        if (bank) {
            columns.add(Column.right("Banco", 0.8f));
        }
        columns.addAll(List.of(
                Column.right("Débito", 0.8f),
                Column.center("Faltas", 0.6f),
                Column.center("Atrasos", 0.6f),
                Column.center("Pendências", 0.8f)));

        List<Row> table = new ArrayList<>();
        for (CollaboratorPeriodEvaluation row : rows) {
            long absences = row.getDays().stream().filter(AttendanceDayEvaluation::isAbsence).count();
            long late = row.countAlert(AttendanceAlertEnum.LATE_ARRIVAL);
            List<Cell> cells = new ArrayList<>(List.of(
                    collaborator(row),
                    Cell.muted(row.getWorkScheduleName()),
                    Cell.muted(AttendanceTimeFormat.duration(row.sumExpected())),
                    Cell.of(AttendanceTimeFormat.duration(row.sumWorked())),
                    Cell.of(AttendanceTimeFormat.duration(row.sumOvertime()))));
            if (bank) {
                cells.add(Cell.strong(AttendanceTimeFormat.signed(row.sumHourBank()), ReportTone.forBalance(row.sumHourBank())));
            }
            cells.addAll(List.of(
                    Cell.of(row.sumDebit() > 0 ? AttendanceTimeFormat.duration(row.sumDebit()) : "-"),
                    Cell.strong(String.valueOf(absences), absences > 0 ? ReportTone.ERROR : ReportTone.MUTED),
                    Cell.strong(String.valueOf(late), late > 0 ? ReportTone.WARNING : ReportTone.MUTED),
                    Cell.strong(String.valueOf(row.pendingDays()), row.pendingDays() > 0 ? ReportTone.WARNING : ReportTone.MUTED)));
            table.add(new Row(cells, false));
        }
        return start(filter)
                .landscape()
                .kpis(kpis)
                .table(columns, table, "Nenhum colaborador com apuração no período.")
                .note("Débito = horas não cumpridas que não vão para o banco de horas. Pendências = dias sem registro, "
                        + "com marcação incompleta ou com solicitação de ajuste aguardando análise.");
    }
}
