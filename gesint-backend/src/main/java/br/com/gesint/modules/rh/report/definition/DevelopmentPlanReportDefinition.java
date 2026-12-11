package br.com.gesint.modules.rh.report.definition;

import java.time.LocalDate;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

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
import br.com.gesint.modules.rh.person.developmentplan.entity.DevelopmentPlan;
import br.com.gesint.modules.rh.person.developmentplan.entity.DevelopmentPlanStatusEnum;
import br.com.gesint.modules.rh.person.developmentplan.repository.DevelopmentPlanRepository;

/** Planos de desenvolvimento (PDI) vigentes no periodo: trilha, gestor, progresso e check-ins. */
@Component
public class DevelopmentPlanReportDefinition extends BaseCatalogReport<DevelopmentPlan> {

    private static final Set<DevelopmentPlanStatusEnum> CLOSED =
            EnumSet.of(DevelopmentPlanStatusEnum.COMPLETED, DevelopmentPlanStatusEnum.CANCELED);

    private final DevelopmentPlanRepository planRepository;

    public DevelopmentPlanReportDefinition(DevelopmentPlanRepository planRepository) {
        super("rh", "development-plans", "developmentplan:read");
        this.planRepository = planRepository;
    }

    @Override
    public String title() {
        return "Planos de desenvolvimento";
    }

    @Override
    protected String slug() {
        return "planos-de-desenvolvimento";
    }

    @Override
    protected String description() {
        return "PDIs vigentes e progresso";
    }

    @Override
    @Transactional(readOnly = true)
    public List<DevelopmentPlan> load(ReportFilterDto filter) {
        return planRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(p -> p.getPlanStatus() != DevelopmentPlanStatusEnum.DRAFT)
                .filter(p -> filter.overlaps(p.getStartDate(), p.getEndDate()) && filter.matchesCollaborator(p.getCollaboratorId()))
                .sorted((a, b) -> ReportFormat.orDash(a.getCollaboratorName()).compareToIgnoreCase(ReportFormat.orDash(b.getCollaboratorName())))
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<DevelopmentPlan> rows) {
        LocalDate today = LocalDate.now(ReportFormat.ZONE);
        long completed = rows.stream().filter(p -> p.getPlanStatus() == DevelopmentPlanStatusEnum.COMPLETED).count();
        long late = rows.stream().filter(p -> isLate(p, today)).count();
        long active = rows.stream().filter(p -> !CLOSED.contains(p.getPlanStatus())).count();
        double progress = rows.stream().filter(p -> p.getPlanStatus() != DevelopmentPlanStatusEnum.CANCELED)
                .mapToInt(p -> p.getProgress() == null ? 0 : p.getProgress()).average().orElse(0);
        return start(filter)
                .landscape()
                .kpis(
                        Kpi.of("Planos", String.valueOf(rows.size())),
                        new Kpi("Em andamento", String.valueOf(active), ReportTone.PRIMARY),
                        new Kpi("Concluídos", String.valueOf(completed), ReportTone.SUCCESS),
                        new Kpi("Atrasados", String.valueOf(late), ReportTone.forCount(late, ReportTone.ERROR)),
                        Kpi.of("Progresso médio", String.format(ReportFormat.PT_BR, "%.0f%%", progress)))
                .table(
                        List.of(
                                Column.left("Colaborador", 1.9f),
                                Column.left("Trilha / objetivo", 1.6f),
                                Column.left("Gestor", 1.3f),
                                Column.center("Início", 0.7f),
                                Column.center("Fim", 0.7f),
                                Column.center("Último check-in", 0.9f),
                                Column.right("Progresso", 0.7f),
                                Column.left("Situação", 1.1f)),
                        rows.stream().map(p -> Row.of(
                                person(p.getCollaboratorName(), null).withSuffix(p.getJobPositionName()),
                                Cell.of(ReportFormat.orDash(p.getTrackName() != null ? p.getTrackName() : p.getTargetJobPositionName())),
                                Cell.muted(ReportFormat.orDash(p.getManagerName())),
                                Cell.of(ReportFormat.date(p.getStartDate())),
                                Cell.of(ReportFormat.date(p.getEndDate())),
                                Cell.muted(p.getLastCheckinAt() == null ? "Nenhum" : ReportFormat.date(p.getLastCheckinAt())),
                                Cell.strong((p.getProgress() == null ? 0 : p.getProgress()) + "%", ReportTone.DEFAULT),
                                isLate(p, today)
                                        ? Cell.strong("Atrasado", ReportTone.ERROR)
                                        : Cell.strong(ReportLabels.planStatus(p.getPlanStatus()), ReportLabels.planTone(p.getPlanStatus()))))
                                .toList(),
                        "Nenhum PDI vigente no período.");
    }

    private static boolean isLate(DevelopmentPlan plan, LocalDate today) {
        return plan.getPlanStatus() == DevelopmentPlanStatusEnum.OVERDUE
                || (!CLOSED.contains(plan.getPlanStatus()) && plan.getEndDate() != null && plan.getEndDate().isBefore(today));
    }
}
