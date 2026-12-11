package br.com.gesint.modules.dp.report.definition;

import java.time.LocalDate;
import java.time.MonthDay;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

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

/** Aniversariantes do periodo (dia e mes), so do quadro ativo. Sem idade: dado pessoal. */
@Component
public class BirthdayReportDefinition extends BaseCatalogReport<Person> {

    private final ReportPeople people;

    public BirthdayReportDefinition(ReportPeople people) {
        super(Set.of("dp", "rh"), "birthdays", "collaborator:read");
        this.people = people;
    }

    @Override
    public String title() {
        return "Aniversariantes";
    }

    @Override
    protected String slug() {
        return "aniversariantes";
    }

    @Override
    protected String description() {
        return "Colaboradores ativos que fazem aniversário no período";
    }

    @Override
    @Transactional(readOnly = true)
    public List<Person> load(ReportFilterDto filter) {
        LocalDate today = LocalDate.now(ReportFormat.ZONE);
        return people.load().all().stream()
                .filter(p -> p.active(today) && p.birthDate() != null && filter.matchesCollaborator(p.id()))
                .filter(p -> inPeriod(MonthDay.from(p.birthDate()), filter))
                .sorted(Comparator.comparing((Person p) -> nextOccurrence(p.birthDate(), filter.getStartDate())))
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<Person> rows) {
        return start(filter)
                .kpis(new Kpi("Aniversariantes", String.valueOf(rows.size()), ReportTone.PRIMARY))
                .table(
                        List.of(
                                Column.left("Data", 0.6f),
                                Column.left("Dia", 0.5f),
                                Column.left("Colaborador", 2.2f),
                                Column.left("Departamento", 1.5f),
                                Column.left("Cargo", 1.6f)),
                        rows.stream().map(p -> {
                            LocalDate date = nextOccurrence(p.birthDate(), filter.getStartDate());
                            return Row.of(
                                    Cell.strong(ReportFormat.day(date), ReportTone.PRIMARY),
                                    Cell.muted(ReportFormat.weekday(date)),
                                    person(p.name(), p.code()),
                                    Cell.muted(ReportFormat.orDash(p.department())),
                                    Cell.of(ReportFormat.orDash(p.jobPosition())));
                        }).toList(),
                        "Nenhum aniversariante no período.");
    }

    private static boolean inPeriod(MonthDay birthday, ReportFilterDto filter) {
        LocalDate date = nextOccurrence(birthday, filter.getStartDate());
        return !date.isAfter(filter.getEndDate());
    }

    /** Proxima data do aniversario a partir de {@code from} (29/02 vira 28/02 fora de ano bissexto). */
    private static LocalDate nextOccurrence(MonthDay birthday, LocalDate from) {
        LocalDate date = birthday.atYear(from.getYear());
        return date.isBefore(from) ? birthday.atYear(from.getYear() + 1) : date;
    }

    private static LocalDate nextOccurrence(LocalDate birthDate, LocalDate from) {
        return nextOccurrence(MonthDay.from(birthDate), from);
    }
}
