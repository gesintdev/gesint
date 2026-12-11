package br.com.gesint.modules.gp.report.definition;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.Predicate;

import br.com.gesint.core.report.BaseCatalogReport;
import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayEvaluation;
import br.com.gesint.modules.gp.attendance.domain.CollaboratorPeriodEvaluation;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;

/** Base dos relatorios do GP (menu Gestao de Ponto > Relatorios): apuracao do periodo filtrado. */
public abstract class GpReportDefinition<R> extends BaseCatalogReport<R> {

    public static final String SYSTEM = "gp";

    protected final AttendanceEvaluationService evaluationService;

    protected GpReportDefinition(AttendanceEvaluationService evaluationService, String key, String authority) {
        super(SYSTEM, key, authority);
        this.evaluationService = evaluationService;
    }

    protected static List<UUID> only(ReportFilterDto filter) {
        return filter.getCollaboratorId() == null ? null : List.of(filter.getCollaboratorId());
    }

    protected List<CollaboratorPeriodEvaluation> evaluate(ReportFilterDto filter) {
        return evaluationService.evaluate(filter.getStartDate(), filter.getEndDate(), only(filter));
    }

    /** Dias de todos os colaboradores que atendem ao filtro, em ordem de data e nome. */
    protected static List<DayEntry> days(
            List<CollaboratorPeriodEvaluation> evaluations, Predicate<AttendanceDayEvaluation> filter) {
        List<DayEntry> entries = new ArrayList<>();
        for (CollaboratorPeriodEvaluation evaluation : evaluations) {
            for (AttendanceDayEvaluation day : evaluation.getDays()) {
                if (filter.test(day)) {
                    entries.add(new DayEntry(evaluation, day));
                }
            }
        }
        entries.sort((a, b) -> {
            int byDate = a.day().getDate().compareTo(b.day().getDate());
            return byDate != 0 ? byDate : a.who().getCollaboratorName().compareToIgnoreCase(b.who().getCollaboratorName());
        });
        return entries;
    }

    /** Nome do colaborador com a matricula em cinza. */
    protected static Cell collaborator(CollaboratorPeriodEvaluation evaluation) {
        return person(evaluation.getCollaboratorName(), evaluation.getCollaboratorCode());
    }

    protected static Cell collaborator(String name, Integer code) {
        return person(name, code);
    }

    /** Um dia de um colaborador. */
    public record DayEntry(CollaboratorPeriodEvaluation who, AttendanceDayEvaluation day) {}
}
