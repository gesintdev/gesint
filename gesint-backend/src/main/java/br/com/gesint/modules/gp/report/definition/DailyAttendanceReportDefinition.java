package br.com.gesint.modules.gp.report.definition;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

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
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayStatusEnum;
import br.com.gesint.modules.gp.attendance.domain.CollaboratorPeriodEvaluation;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;

/** Frequencia dia a dia da equipe: escalados, presentes, faltas, atrasos e ausencias justificadas. */
@Component
public class DailyAttendanceReportDefinition extends GpReportDefinition<DailyAttendanceReportDefinition.Day> {

    public DailyAttendanceReportDefinition(AttendanceEvaluationService evaluationService) {
        super(evaluationService, "daily-attendance", "attendance:read");
    }

    @Override
    public String title() {
        return "Frequência diária";
    }

    @Override
    protected String slug() {
        return "frequencia-diaria";
    }

    @Override
    protected String description() {
        return "Presença da equipe dia a dia";
    }

    @Override
    @Transactional(readOnly = true)
    public List<Day> load(ReportFilterDto filter) {
        Map<LocalDate, Day> byDate = new TreeMap<>();
        for (CollaboratorPeriodEvaluation evaluation : evaluate(filter)) {
            for (AttendanceDayEvaluation day : evaluation.getDays()) {
                Day current = byDate.computeIfAbsent(day.getDate(), Day::new);
                current.count(day);
            }
        }
        return new ArrayList<>(byDate.values());
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<Day> rows) {
        long scheduled = rows.stream().mapToLong(d -> d.scheduled).sum();
        long present = rows.stream().mapToLong(d -> d.present).sum();
        long absent = rows.stream().mapToLong(d -> d.absent).sum();
        long late = rows.stream().mapToLong(d -> d.late).sum();
        return start(filter)
                .kpis(
                        new Kpi("Presença média", rate(present, scheduled), ReportTone.PRIMARY),
                        Kpi.of("Escalas no período", String.valueOf(scheduled)),
                        new Kpi("Faltas", String.valueOf(absent), ReportTone.forCount(absent, ReportTone.ERROR)),
                        new Kpi("Atrasos", String.valueOf(late), ReportTone.forCount(late, ReportTone.WARNING)))
                .table(
                        List.of(
                                Column.left("Data", 0.7f),
                                Column.left("Dia", 0.5f),
                                Column.center("Escalados", 0.8f),
                                Column.center("Presentes", 0.8f),
                                Column.center("Faltas", 0.7f),
                                Column.center("Atrasos", 0.7f),
                                Column.center("Férias / afast.", 0.9f),
                                Column.center("Folga / feriado", 0.9f),
                                Column.right("Presença", 0.8f)),
                        rows.stream()
                                .map(day -> new Row(List.of(
                                        Cell.of(ReportFormat.date(day.date)),
                                        Cell.muted(ReportFormat.weekday(day.date)),
                                        Cell.of(String.valueOf(day.scheduled)),
                                        Cell.of(String.valueOf(day.present)),
                                        Cell.strong(String.valueOf(day.absent), day.absent > 0 ? ReportTone.ERROR : ReportTone.MUTED),
                                        Cell.strong(String.valueOf(day.late), day.late > 0 ? ReportTone.WARNING : ReportTone.MUTED),
                                        Cell.of(String.valueOf(day.away)),
                                        Cell.muted(String.valueOf(day.resting)),
                                        Cell.strong(day.scheduled == 0 ? "-" : rate(day.present, day.scheduled), ReportTone.DEFAULT)),
                                        day.scheduled == 0))
                                .toList(),
                        "Nenhum dia apurado no período.")
                .note("Escalados = colaboradores com jornada prevista no dia (dias futuros não entram). Presença = "
                        + "presentes dividido por escalados.");
    }

    private static String rate(long part, long total) {
        return total == 0 ? "-" : String.format(ReportFormat.PT_BR, "%.1f%%", part * 100.0 / total);
    }

    /** Contagem de um dia para a equipe inteira. */
    public static final class Day {
        final LocalDate date;
        long scheduled;
        long present;
        long absent;
        long late;
        long away;
        long resting;

        Day(LocalDate date) {
            this.date = date;
        }

        void count(AttendanceDayEvaluation day) {
            AttendanceDayStatusEnum status = day.getStatus();
            if (status == AttendanceDayStatusEnum.VACATION || status == AttendanceDayStatusEnum.LEAVE) {
                away++;
                return;
            }
            if (status == AttendanceDayStatusEnum.DAY_OFF || status == AttendanceDayStatusEnum.HOLIDAY) {
                resting++;
                return;
            }
            if (!day.countsForAbsenteeism()) {
                return;
            }
            scheduled++;
            if (day.isAbsence()) {
                absent++;
            } else if (day.getWorkedMinutes() > 0 || day.getClockIn() != null) {
                present++;
            }
            if (day.hasAlert(AttendanceAlertEnum.LATE_ARRIVAL)) {
                late++;
            }
        }
    }
}
