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
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayEvaluation;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayStatusEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;

/** Trabalho em dias de folga e feriados (adicional de 100% ou folga compensatoria). */
@Component
public class RestDayWorkReportDefinition extends GpReportDefinition<GpReportDefinition.DayEntry> {

    public RestDayWorkReportDefinition(AttendanceEvaluationService evaluationService) {
        super(evaluationService, "rest-day-work", "attendance:read");
    }

    @Override
    public String title() {
        return "Trabalho em folgas e feriados";
    }

    @Override
    protected String slug() {
        return "folgas-e-feriados";
    }

    @Override
    protected String description() {
        return "Jornadas em dias de descanso";
    }

    @Override
    @Transactional(readOnly = true)
    public List<DayEntry> load(ReportFilterDto filter) {
        return days(evaluate(filter), day -> day.getWorkedMinutes() > 0
                && (day.getStatus() == AttendanceDayStatusEnum.DAY_OFF || day.getStatus() == AttendanceDayStatusEnum.HOLIDAY));
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<DayEntry> rows) {
        long dayOff = rows.stream().filter(e -> e.day().getStatus() == AttendanceDayStatusEnum.DAY_OFF).count();
        long holiday = rows.size() - dayOff;
        int worked = rows.stream().mapToInt(e -> e.day().getWorkedMinutes()).sum();
        long people = rows.stream().map(e -> e.who().getCollaboratorId()).distinct().count();
        return start(filter)
                .kpis(
                        Kpi.of("Dias em folga", String.valueOf(dayOff)),
                        Kpi.of("Dias em feriado", String.valueOf(holiday)),
                        new Kpi("Horas trabalhadas", AttendanceTimeFormat.duration(worked), ReportTone.PRIMARY),
                        Kpi.of("Colaboradores", String.valueOf(people)))
                .table(
                        List.of(
                                Column.left("Data", 0.6f),
                                Column.left("Dia", 0.45f),
                                Column.left("Colaborador", 2f),
                                Column.left("Tipo", 0.8f),
                                Column.center("Entrada", 0.65f),
                                Column.center("Saída", 0.65f),
                                Column.right("Trabalhado", 0.8f),
                                Column.right("Extra paga", 0.8f),
                                Column.right("Banco", 0.7f)),
                        rows.stream()
                                .map(entry -> {
                                    AttendanceDayEvaluation day = entry.day();
                                    boolean isHoliday = day.getStatus() == AttendanceDayStatusEnum.HOLIDAY;
                                    return Row.of(
                                            Cell.of(ReportFormat.day(day.getDate())),
                                            Cell.muted(ReportFormat.weekday(day.getDate())),
                                            collaborator(entry.who()),
                                            Cell.strong(isHoliday ? "Feriado" : "Folga", ReportTone.PRIMARY),
                                            Cell.of(AttendanceTimeFormat.clock(day.getClockIn())),
                                            Cell.of(AttendanceTimeFormat.clock(day.getClockOut())),
                                            Cell.strong(AttendanceTimeFormat.duration(day.getWorkedMinutes()), ReportTone.DEFAULT),
                                            Cell.of(day.getOvertimeMinutes() > 0 ? AttendanceTimeFormat.duration(day.getOvertimeMinutes()) : "-"),
                                            Cell.strong(day.getHourBankMinutes() > 0 ? AttendanceTimeFormat.signed(day.getHourBankMinutes()) : "-",
                                                    ReportTone.SUCCESS));
                                })
                                .toList(),
                        "Nenhum trabalho em folga ou feriado no período.")
                .note("Trabalho em domingos e feriados sem folga compensatória deve ser pago em dobro "
                        + "(Lei 605/49, art. 9º, e Súmula 146 do TST).");
    }
}
