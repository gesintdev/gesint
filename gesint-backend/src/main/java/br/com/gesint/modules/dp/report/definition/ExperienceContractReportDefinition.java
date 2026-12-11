package br.com.gesint.modules.dp.report.definition;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.report.BaseCatalogReport;
import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.rh.report.support.ReportPeople;
import br.com.gesint.modules.rh.report.support.ReportPeople.Person;

/** Contratos de experiencia que vencem no periodo (prazo para efetivar, prorrogar ou encerrar). */
@Component
public class ExperienceContractReportDefinition extends BaseCatalogReport<Person> {

    private final ReportPeople people;

    public ExperienceContractReportDefinition(ReportPeople people) {
        super("dp", "experience-contracts", "collaborator:read");
        this.people = people;
    }

    @Override
    public String title() {
        return "Contratos de experiência";
    }

    @Override
    protected String slug() {
        return "contratos-de-experiencia";
    }

    @Override
    protected String description() {
        return "Vencimentos no período";
    }

    @Override
    @Transactional(readOnly = true)
    public List<Person> load(ReportFilterDto filter) {
        LocalDate today = LocalDate.now(ReportFormat.ZONE);
        return people.load().all().stream()
                .filter(p -> p.active(today) && filter.covers(p.experienceDueDate()) && filter.matchesCollaborator(p.id()))
                .sorted((a, b) -> a.experienceDueDate().compareTo(b.experienceDueDate()))
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<Person> rows) {
        LocalDate today = LocalDate.now(ReportFormat.ZONE);
        long late = rows.stream().filter(p -> p.experienceDueDate().isBefore(today)).count();
        long week = rows.stream().filter(p -> !p.experienceDueDate().isBefore(today)
                && ChronoUnit.DAYS.between(today, p.experienceDueDate()) <= 7).count();
        return start(filter)
                .kpis(
                        Kpi.of("Contratos", String.valueOf(rows.size())),
                        new Kpi("Vencem em 7 dias", String.valueOf(week), ReportTone.forCount(week, ReportTone.WARNING)),
                        new Kpi("Já vencidos", String.valueOf(late), ReportTone.forCount(late, ReportTone.ERROR)))
                .table(
                        List.of(
                                Column.left("Colaborador", 2.1f),
                                Column.left("Departamento", 1.3f),
                                Column.left("Cargo", 1.5f),
                                Column.center("Admissão", 0.8f),
                                Column.center("Vencimento", 0.8f),
                                Column.left("Prazo", 1f)),
                        rows.stream().map(p -> {
                            long days = ChronoUnit.DAYS.between(today, p.experienceDueDate());
                            Cell deadline = days < 0
                                    ? Cell.strong("Venceu há " + (-days) + " dias", ReportTone.ERROR)
                                    : Cell.strong(days == 0 ? "Vence hoje" : "Em " + days + " dias",
                                            days <= 7 ? ReportTone.WARNING : ReportTone.DEFAULT);
                            return Row.of(
                                    person(p.name(), p.code()),
                                    Cell.muted(ReportFormat.orDash(p.department())),
                                    Cell.of(ReportFormat.orDash(p.jobPosition())),
                                    Cell.of(ReportFormat.date(p.admissionDate())),
                                    Cell.strong(ReportFormat.date(p.experienceDueDate()), ReportTone.DEFAULT),
                                    deadline);
                        }).toList(),
                        "Nenhum contrato de experiência vence no período.")
                .note("O contrato de experiência tem no máximo 90 dias, com uma única prorrogação (CLT, arts. 445 e 451). "
                        + "Passado o prazo sem decisão, vira contrato por prazo indeterminado.");
    }
}
