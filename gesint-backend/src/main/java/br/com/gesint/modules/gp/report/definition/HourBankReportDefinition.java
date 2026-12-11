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
import br.com.gesint.modules.gp.hourbank.dto.HourBankResponseDto;
import br.com.gesint.modules.gp.hourbank.service.IHourBankService;
import br.com.gesint.core.report.ReportFilterDto;

/** Saldos do banco de horas: anterior, creditos, debitos e saldo final (mesma conta da tela). */
@Component
public class HourBankReportDefinition extends GpReportDefinition<HourBankResponseDto.Row> {

    private final IHourBankService hourBankService;

    public HourBankReportDefinition(AttendanceEvaluationService evaluationService, IHourBankService hourBankService) {
        super(evaluationService, "hour-bank", "hourbank:read");
        this.hourBankService = hourBankService;
    }

    @Override
    public String title() {
        return "Banco de horas";
    }

    @Override
    protected String slug() {
        return "banco-de-horas";
    }

    @Override
    protected String description() {
        return "Saldos por colaborador";
    }

    @Override
    @Transactional(readOnly = true)
    public List<HourBankResponseDto.Row> load(ReportFilterDto filter) {
        return hourBankService.balances(filter.getStartDate(), filter.getEndDate()).getRows().stream()
                .filter(row -> filter.getCollaboratorId() == null || filter.getCollaboratorId().equals(row.getCollaboratorId()))
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<HourBankResponseDto.Row> rows) {
        if (!evaluationService.settings().isHourBankEnabled()) {
            return start(filter).note("O banco de horas está desativado nas configurações do ponto. "
                    + "As horas além da jornada são tratadas como horas extras.");
        }
        int credit = rows.stream().mapToInt(HourBankResponseDto.Row::getPeriodCreditMinutes).sum();
        int debit = rows.stream().mapToInt(HourBankResponseDto.Row::getPeriodDebitMinutes).sum();
        int total = rows.stream().mapToInt(HourBankResponseDto.Row::getTotalBalanceMinutes).sum();
        long negative = rows.stream().filter(row -> row.getTotalBalanceMinutes() < 0).count();
        return start(filter)
                .kpis(
                        new Kpi("Créditos no período", AttendanceTimeFormat.signed(credit), ReportTone.SUCCESS),
                        new Kpi("Débitos no período", AttendanceTimeFormat.signed(-debit), debit > 0 ? ReportTone.ERROR : ReportTone.DEFAULT),
                        new Kpi("Saldo total", AttendanceTimeFormat.signed(total), ReportTone.forBalance(total)),
                        new Kpi("Com saldo negativo", String.valueOf(negative), ReportTone.forCount(negative, ReportTone.ERROR)))
                .table(
                        List.of(
                                Column.left("Colaborador", 2.2f),
                                Column.left("Escala", 1.4f),
                                Column.right("Saldo anterior", 0.9f),
                                Column.right("Créditos", 0.8f),
                                Column.right("Débitos", 0.8f),
                                Column.right("No período", 0.8f),
                                Column.right("Saldo final", 0.9f)),
                        rows.stream()
                                .map(row -> Row.of(
                                        collaborator(row.getCollaboratorName(), null),
                                        Cell.muted(ReportFormat.orDash(row.getWorkScheduleName())),
                                        Cell.strong(AttendanceTimeFormat.signed(row.getPreviousBalanceMinutes()),
                                                ReportTone.forBalance(row.getPreviousBalanceMinutes())),
                                        Cell.of(AttendanceTimeFormat.signed(row.getPeriodCreditMinutes())),
                                        Cell.of(AttendanceTimeFormat.signed(-row.getPeriodDebitMinutes())),
                                        Cell.strong(AttendanceTimeFormat.signed(row.getPeriodBalanceMinutes()),
                                                ReportTone.forBalance(row.getPeriodBalanceMinutes())),
                                        Cell.strong(AttendanceTimeFormat.signed(row.getTotalBalanceMinutes()),
                                                ReportTone.forBalance(row.getTotalBalanceMinutes()))))
                                .toList(),
                        "Nenhum colaborador com banco de horas no período.")
                .note("Saldo anterior = acumulado desde o início do banco de horas até o dia anterior ao período. "
                        + "O acordo de banco de horas define o prazo de compensação (CLT, art. 59, §§ 2º, 5º e 6º).");
    }
}
