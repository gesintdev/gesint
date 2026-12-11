package br.com.gesint.modules.gp.report.definition;

import java.time.LocalDate;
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
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayEvaluation;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayStatusEnum;
import br.com.gesint.modules.gp.attendance.domain.CollaboratorPeriodEvaluation;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;

/** Ferias e afastamentos que caem no periodo, em intervalos continuos por colaborador. */
@Component
public class AbsencePeriodsReportDefinition extends GpReportDefinition<AbsencePeriodsReportDefinition.Span> {

    public AbsencePeriodsReportDefinition(AttendanceEvaluationService evaluationService) {
        super(evaluationService, "absence-periods", "attendance:read");
    }

    @Override
    public String title() {
        return "Férias e afastamentos";
    }

    @Override
    protected String slug() {
        return "ferias-e-afastamentos";
    }

    @Override
    protected String description() {
        return "Ausências justificadas que impactam a jornada";
    }

    @Override
    @Transactional(readOnly = true)
    public List<Span> load(ReportFilterDto filter) {
        List<Span> spans = new ArrayList<>();
        for (CollaboratorPeriodEvaluation evaluation : evaluate(filter)) {
            Span open = null;
            for (AttendanceDayEvaluation day : evaluation.getDays()) {
                AttendanceDayStatusEnum status = day.getStatus();
                boolean away = status == AttendanceDayStatusEnum.VACATION || status == AttendanceDayStatusEnum.LEAVE;
                if (open != null && (!away || status != open.status() || !day.getDate().equals(open.end().plusDays(1)))) {
                    spans.add(open);
                    open = null;
                }
                if (away) {
                    open = open == null
                            ? new Span(evaluation, status, day.getDate(), day.getDate(), 1)
                            : new Span(evaluation, status, open.start(), day.getDate(), open.days() + 1);
                }
            }
            if (open != null) {
                spans.add(open);
            }
        }
        spans.sort((a, b) -> a.start().compareTo(b.start()));
        return spans;
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<Span> rows) {
        long vacationPeople = rows.stream().filter(s -> s.status() == AttendanceDayStatusEnum.VACATION)
                .map(s -> s.who().getCollaboratorId()).distinct().count();
        long leavePeople = rows.stream().filter(s -> s.status() == AttendanceDayStatusEnum.LEAVE)
                .map(s -> s.who().getCollaboratorId()).distinct().count();
        long vacationDays = rows.stream().filter(s -> s.status() == AttendanceDayStatusEnum.VACATION).mapToLong(Span::days).sum();
        long leaveDays = rows.stream().filter(s -> s.status() == AttendanceDayStatusEnum.LEAVE).mapToLong(Span::days).sum();
        return start(filter)
                .kpis(
                        new Kpi("Em férias", String.valueOf(vacationPeople), ReportTone.INFO),
                        Kpi.of("Dias de férias", String.valueOf(vacationDays)),
                        new Kpi("Afastados", String.valueOf(leavePeople), ReportTone.INFO),
                        Kpi.of("Dias de afastamento", String.valueOf(leaveDays)))
                .table(
                        List.of(
                                Column.left("Colaborador", 2.2f),
                                Column.left("Departamento", 1.3f),
                                Column.left("Tipo", 0.9f),
                                Column.center("Início", 0.7f),
                                Column.center("Fim", 0.7f),
                                Column.right("Dias no período", 0.8f)),
                        rows.stream()
                                .map(span -> Row.of(
                                        collaborator(span.who()),
                                        Cell.muted(ReportFormat.orDash(span.who().getDepartmentName())),
                                        Cell.strong(span.status() == AttendanceDayStatusEnum.VACATION ? "Férias" : "Afastamento",
                                                ReportTone.INFO),
                                        Cell.of(ReportFormat.date(span.start())),
                                        Cell.of(ReportFormat.date(span.end())),
                                        Cell.of(String.valueOf(span.days()))))
                                .toList(),
                        "Nenhuma férias ou afastamento no período.")
                .note("Datas limitadas ao período do relatório. Atestados e afastamentos não mostram o motivo médico "
                        + "(LGPD, dado sensível).");
    }

    /** Intervalo continuo de ferias ou afastamento de um colaborador. */
    public record Span(
            CollaboratorPeriodEvaluation who, AttendanceDayStatusEnum status, LocalDate start, LocalDate end, int days) {}
}
