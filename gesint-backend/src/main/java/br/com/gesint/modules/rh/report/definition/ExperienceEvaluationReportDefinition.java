package br.com.gesint.modules.rh.report.definition;

import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.report.BaseCatalogReport;
import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.rh.report.support.ReportLabels;
import br.com.gesint.modules.rh.person.experience.entity.ExperienceDecisionEnum;
import br.com.gesint.modules.rh.person.experience.entity.ExperienceEvaluation;
import br.com.gesint.modules.rh.person.experience.repository.ExperienceEvaluationRepository;

/** Avaliacoes do periodo de experiencia com vencimento no periodo: nota media e decisao. */
@Component
public class ExperienceEvaluationReportDefinition extends BaseCatalogReport<ExperienceEvaluation> {

    private final ExperienceEvaluationRepository evaluationRepository;

    public ExperienceEvaluationReportDefinition(ExperienceEvaluationRepository evaluationRepository) {
        super("rh", "experience-evaluations", "experience:read");
        this.evaluationRepository = evaluationRepository;
    }

    @Override
    public String title() {
        return "Avaliações de experiência";
    }

    @Override
    protected String slug() {
        return "avaliacoes-de-experiencia";
    }

    @Override
    protected String description() {
        return "Decisões do período de experiência";
    }

    @Override
    @Transactional(readOnly = true)
    public List<ExperienceEvaluation> load(ReportFilterDto filter) {
        return evaluationRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(e -> filter.covers(e.getExperienceDueDate()) && filter.matchesCollaborator(e.getCollaboratorId()))
                .sorted((a, b) -> a.getExperienceDueDate().compareTo(b.getExperienceDueDate()))
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<ExperienceEvaluation> rows) {
        long effective = rows.stream().filter(e -> e.getDecision() == ExperienceDecisionEnum.EFFECTIVE
                || e.getDecision() == ExperienceDecisionEnum.AUTO_EFFECTIVE).count();
        long extended = rows.stream().filter(e -> e.getDecision() == ExperienceDecisionEnum.EXTEND).count();
        long ended = rows.stream().filter(e -> e.getDecision() == ExperienceDecisionEnum.END).count();
        long pending = rows.stream().filter(e -> e.getDecision() == null).count();
        return start(filter)
                .landscape()
                .kpis(
                        Kpi.of("Avaliações", String.valueOf(rows.size())),
                        new Kpi("Efetivados", String.valueOf(effective), ReportTone.SUCCESS),
                        new Kpi("Prorrogados", String.valueOf(extended), ReportTone.INFO),
                        new Kpi("Encerrados", String.valueOf(ended), ReportTone.forCount(ended, ReportTone.ERROR)),
                        new Kpi("Aguardando decisão", String.valueOf(pending), ReportTone.forCount(pending, ReportTone.WARNING)))
                .table(
                        List.of(
                                Column.left("Colaborador", 1.9f),
                                Column.left("Cargo", 1.4f),
                                Column.center("Admissão", 0.75f),
                                Column.center("Vencimento", 0.8f),
                                Column.left("Avaliador", 1.3f),
                                Column.right("Nota média", 0.7f),
                                Column.left("Decisão", 1.2f),
                                Column.left("Motivo", 1.6f)),
                        rows.stream().map(e -> Row.of(
                                person(e.getCollaboratorName(), null),
                                Cell.muted(ReportFormat.orDash(e.getJobPositionName())),
                                Cell.of(ReportFormat.date(e.getAdmissionDate())),
                                Cell.strong(ReportFormat.date(e.getExperienceDueDate()), ReportTone.DEFAULT),
                                Cell.muted(ReportFormat.orDash(e.getEvaluatorName())),
                                Cell.of(e.getAverageScore() == null ? "-" : ReportFormat.number(e.getAverageScore())),
                                Cell.strong(ReportLabels.experienceDecision(e.getDecision()), ReportLabels.experienceTone(e.getDecision())),
                                Cell.muted(ReportFormat.orDash(e.getDecisionReason())))).toList(),
                        "Nenhuma avaliação de experiência com vencimento no período.");
    }
}
