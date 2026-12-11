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
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.gp.attendance.domain.AttendanceAlertEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayEvaluation;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayStatusEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.attendance.domain.CollaboratorPeriodEvaluation;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;

/** Absenteismo: faltas, atrasos e saidas antecipadas, com a taxa de horas perdidas. */
@Component
public class AbsenteeismReportDefinition extends GpReportDefinition<CollaboratorPeriodEvaluation> {

    public AbsenteeismReportDefinition(AttendanceEvaluationService evaluationService) {
        super(evaluationService, "absenteeism", "attendance:read");
    }

    @Override
    public String title() {
        return "Faltas e atrasos";
    }

    @Override
    protected String slug() {
        return "absenteismo";
    }

    @Override
    protected String description() {
        return "Absenteísmo e pontualidade";
    }

    @Override
    @Transactional(readOnly = true)
    public List<CollaboratorPeriodEvaluation> load(ReportFilterDto filter) {
        return evaluate(filter);
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<CollaboratorPeriodEvaluation> rows) {
        Totals overall = new Totals();
        List<Row> summary = new ArrayList<>();
        for (CollaboratorPeriodEvaluation row : rows) {
            Totals totals = Totals.of(row);
            overall.add(totals);
            summary.add(Row.of(
                    collaborator(row),
                    Cell.of(String.valueOf(totals.workDays)),
                    Cell.strong(String.valueOf(totals.absences), totals.absences > 0 ? ReportTone.ERROR : ReportTone.MUTED),
                    Cell.of(totals.lateCount + " · " + AttendanceTimeFormat.duration((int) totals.lateMinutes)),
                    Cell.of(totals.earlyCount + " · " + AttendanceTimeFormat.duration((int) totals.earlyMinutes)),
                    Cell.of(AttendanceTimeFormat.duration(totals.lostMinutes())),
                    Cell.strong(totals.rate(), totals.lostMinutes() > 0 ? ReportTone.WARNING : ReportTone.SUCCESS)));
        }

        List<DayEntry> occurrences = days(rows, day -> day.isAbsence()
                || day.hasAlert(AttendanceAlertEnum.LATE_ARRIVAL)
                || day.hasAlert(AttendanceAlertEnum.EARLY_LEAVE));
        List<Row> detail = new ArrayList<>();
        for (DayEntry entry : occurrences) {
            AttendanceDayEvaluation day = entry.day();
            String scheduled = day.getScheduledStart() != null
                    ? AttendanceTimeFormat.clock(day.getScheduledStart()) + " – " + AttendanceTimeFormat.clock(day.getScheduledEnd())
                    : "-";
            String clocked = day.getClockIn() != null || day.getClockOut() != null
                    ? AttendanceTimeFormat.clock(day.getClockIn()) + " – " + AttendanceTimeFormat.clock(day.getClockOut())
                    : "-";
            if (day.isAbsence()) {
                detail.add(row(entry, Cell.strong(day.getStatus() == AttendanceDayStatusEnum.MISSING ? "Sem registro" : "Falta",
                        ReportTone.ERROR), scheduled, clocked, AttendanceTimeFormat.duration(day.getExpectedMinutes())));
                continue;
            }
            if (day.hasAlert(AttendanceAlertEnum.LATE_ARRIVAL)) {
                detail.add(row(entry, Cell.strong("Atraso", ReportTone.WARNING), scheduled, clocked,
                        AttendanceTimeFormat.duration(day.getLateMinutes())));
            }
            if (day.hasAlert(AttendanceAlertEnum.EARLY_LEAVE)) {
                detail.add(row(entry, Cell.strong("Saída antecipada", ReportTone.WARNING), scheduled, clocked,
                        AttendanceTimeFormat.duration(day.getEarlyLeaveMinutes())));
            }
        }

        return start(filter)
                .kpis(
                        new Kpi("Taxa de absenteísmo", overall.rate(), overall.lostMinutes() > 0 ? ReportTone.WARNING : ReportTone.SUCCESS),
                        new Kpi("Faltas", String.valueOf(overall.absences), ReportTone.forCount(overall.absences, ReportTone.ERROR)),
                        new Kpi("Atrasos", String.valueOf(overall.lateCount), ReportTone.forCount(overall.lateCount, ReportTone.WARNING)),
                        new Kpi("Saídas antecipadas", String.valueOf(overall.earlyCount), ReportTone.forCount(overall.earlyCount, ReportTone.WARNING)),
                        Kpi.of("Horas perdidas", AttendanceTimeFormat.duration(overall.lostMinutes())))
                .section("Por colaborador", null)
                .table(
                        List.of(
                                Column.left("Colaborador", 2.3f),
                                Column.center("Dias de jornada", 0.9f),
                                Column.center("Faltas", 0.6f),
                                Column.center("Atrasos", 0.9f),
                                Column.center("Saídas antecipadas", 1f),
                                Column.right("Horas perdidas", 0.9f),
                                Column.right("Taxa", 0.6f)),
                        summary,
                        "Nenhum colaborador com apuração no período.")
                .section("Ocorrências", null)
                .table(
                        List.of(
                                Column.left("Data", 0.6f),
                                Column.left("Dia", 0.45f),
                                Column.left("Colaborador", 2f),
                                Column.left("Ocorrência", 1.1f),
                                Column.center("Escala", 1f),
                                Column.center("Marcação", 1f),
                                Column.right("Tempo", 0.7f)),
                        detail,
                        "Nenhuma falta, atraso ou saída antecipada no período.")
                .note("Taxa de absenteísmo = horas perdidas (faltas, atrasos e saídas antecipadas) dividido pela jornada "
                        + "prevista dos dias com escala. Férias, afastamentos e atestados não contam como falta.");
    }

    private static Row row(DayEntry entry, Cell occurrence, String scheduled, String clocked, String time) {
        return Row.of(
                Cell.of(ReportFormat.day(entry.day().getDate())),
                Cell.muted(ReportFormat.weekday(entry.day().getDate())),
                collaborator(entry.who()),
                occurrence,
                Cell.muted(scheduled),
                Cell.of(clocked),
                Cell.of(time));
    }

    /** Acumulado de absenteismo de um colaborador (ou do grupo). */
    private static final class Totals {
        long workDays;
        long absences;
        long lateCount;
        long earlyCount;
        long absenceMinutes;
        long lateMinutes;
        long earlyMinutes;
        long expectedMinutes;

        static Totals of(CollaboratorPeriodEvaluation evaluation) {
            Totals totals = new Totals();
            for (AttendanceDayEvaluation day : evaluation.getDays()) {
                if (!day.countsForAbsenteeism()) {
                    continue;
                }
                totals.workDays++;
                totals.expectedMinutes += day.getExpectedMinutes();
                if (day.isAbsence()) {
                    totals.absences++;
                    totals.absenceMinutes += day.getExpectedMinutes();
                }
                if (day.hasAlert(AttendanceAlertEnum.LATE_ARRIVAL)) {
                    totals.lateCount++;
                    totals.lateMinutes += day.getLateMinutes();
                }
                if (day.hasAlert(AttendanceAlertEnum.EARLY_LEAVE)) {
                    totals.earlyCount++;
                    totals.earlyMinutes += day.getEarlyLeaveMinutes();
                }
            }
            return totals;
        }

        void add(Totals other) {
            workDays += other.workDays;
            absences += other.absences;
            lateCount += other.lateCount;
            earlyCount += other.earlyCount;
            absenceMinutes += other.absenceMinutes;
            lateMinutes += other.lateMinutes;
            earlyMinutes += other.earlyMinutes;
            expectedMinutes += other.expectedMinutes;
        }

        int lostMinutes() {
            return (int) (absenceMinutes + lateMinutes + earlyMinutes);
        }

        String rate() {
            if (expectedMinutes == 0) {
                return "0,0%";
            }
            return String.format(ReportFormat.PT_BR, "%.1f%%", lostMinutes() * 100.0 / expectedMinutes);
        }
    }
}
