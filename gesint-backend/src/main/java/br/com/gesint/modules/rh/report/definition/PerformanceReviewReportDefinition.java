package br.com.gesint.modules.rh.report.definition;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.report.BaseCatalogReport;
import br.com.gesint.core.report.ReportBlock.Card;
import br.com.gesint.core.report.ReportBlock.CardLine;
import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.modules.rh.report.support.ReportLabels;
import br.com.gesint.modules.rh.person.performance.entity.PerformanceRatingEnum;
import br.com.gesint.modules.rh.person.performance.entity.PerformanceReview;
import br.com.gesint.modules.rh.person.performance.repository.PerformanceReviewRepository;
import br.com.gesint.modules.rh.report.support.ReportPeople;
import br.com.gesint.modules.rh.report.support.ReportPeople.Person;

/** Avaliacoes de desempenho do periodo e a distribuicao dos conceitos. */
@Component
public class PerformanceReviewReportDefinition extends BaseCatalogReport<PerformanceReview> {

    private final ReportPeople people;
    private final PerformanceReviewRepository reviewRepository;

    public PerformanceReviewReportDefinition(ReportPeople people, PerformanceReviewRepository reviewRepository) {
        super("rh", "performance-reviews", "performance:read");
        this.people = people;
        this.reviewRepository = reviewRepository;
    }

    @Override
    public String title() {
        return "Avaliações de desempenho";
    }

    @Override
    protected String slug() {
        return "avaliacoes-de-desempenho";
    }

    @Override
    protected String description() {
        return "Conceitos por colaborador";
    }

    @Override
    @Transactional(readOnly = true)
    public List<PerformanceReview> load(ReportFilterDto filter) {
        return reviewRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(r -> filter.overlaps(r.getPeriodStart(), r.getPeriodEnd()) && filter.matchesCollaborator(r.getCollaboratorId()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ReportDocument document(ReportFilterDto filter, List<PerformanceReview> rows) {
        ReportPeople.Directory directory = people.load();
        List<PerformanceReview> sorted = rows.stream()
                .sorted((a, b) -> ReportFormat.orDash(directory.name(a.getCollaboratorId()))
                        .compareToIgnoreCase(ReportFormat.orDash(directory.name(b.getCollaboratorId()))))
                .toList();
        List<Kpi> kpis = new ArrayList<>();
        kpis.add(Kpi.of("Avaliações", String.valueOf(rows.size())));
        List<CardLine> distribution = new ArrayList<>();
        for (PerformanceRatingEnum rating : PerformanceRatingEnum.values()) {
            long count = rows.stream().filter(r -> r.getRating() == rating).count();
            kpis.add(new Kpi(ReportLabels.rating(rating), String.valueOf(count), ReportLabels.ratingTone(rating)));
            distribution.add(new CardLine(ReportLabels.rating(rating), count + " · " + ReportFormat.percent(count, rows.size()),
                    ReportLabels.ratingTone(rating)));
        }
        return start(filter)
                .kpis(kpis)
                .table(
                        List.of(
                                Column.left("Colaborador", 2f),
                                Column.left("Departamento", 1.3f),
                                Column.left("Período avaliado", 1.4f),
                                Column.left("Avaliador", 1.3f),
                                Column.left("Conceito", 1f)),
                        sorted.stream().map(r -> {
                            Person person = directory.get(r.getCollaboratorId());
                            return Row.of(
                                    person == null ? Cell.of("-") : person(person.name(), person.code()),
                                    Cell.muted(person == null ? "-" : ReportFormat.orDash(person.department())),
                                    Cell.of(ReportFormat.period(r.getPeriodStart(), r.getPeriodEnd())),
                                    Cell.muted(ReportFormat.orDash(r.getReviewerName())),
                                    Cell.strong(ReportLabels.rating(r.getRating()), ReportLabels.ratingTone(r.getRating())));
                        }).toList(),
                        "Nenhuma avaliação de desempenho no período.")
                .cards(new Card("Distribuição dos conceitos", distribution));
    }
}
