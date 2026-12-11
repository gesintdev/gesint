package br.com.gesint.modules.dp.report.definition;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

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
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.rh.report.support.ReportLabels;
import br.com.gesint.modules.rh.report.support.ReportPeople;
import br.com.gesint.modules.rh.report.support.ReportPeople.Person;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.dp.offboarding.entity.Offboarding;
import br.com.gesint.modules.dp.offboarding.repository.OffboardingRepository;

/** Entradas e saidas do periodo e a rotatividade (turnover) sobre o quadro medio. */
@Component
public class TurnoverReportDefinition extends BaseCatalogReport<TurnoverReportDefinition.Movement> {

    private final ReportPeople people;
    private final OffboardingRepository offboardingRepository;

    public TurnoverReportDefinition(ReportPeople people, OffboardingRepository offboardingRepository) {
        super(Set.of("dp", "rh"), "turnover", "collaborator:read");
        this.people = people;
        this.offboardingRepository = offboardingRepository;
    }

    @Override
    public String title() {
        return "Admissões e desligamentos";
    }

    @Override
    protected String slug() {
        return "admissoes-e-desligamentos";
    }

    @Override
    protected String description() {
        return "Movimentação do quadro e turnover";
    }

    @Override
    @Transactional(readOnly = true)
    public List<Movement> load(ReportFilterDto filter) {
        ReportPeople.Directory directory = people.load();
        Map<UUID, Offboarding> dismissals = offboardingRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED)
                .stream()
                .filter(o -> filter.covers(o.getDismissalDate()) && filter.matchesCollaborator(o.getCollaboratorId()))
                .collect(Collectors.toMap(Offboarding::getCollaboratorId, o -> o, (a, b) -> a));
        List<Movement> movements = new java.util.ArrayList<>();
        int headcountStart = 0;
        int headcountEnd = 0;
        for (Person person : directory.all()) {
            if (!filter.matchesCollaborator(person.id())) {
                continue;
            }
            if (person.employedOn(filter.getStartDate())) {
                headcountStart++;
            }
            if (person.employedOn(filter.getEndDate())) {
                headcountEnd++;
            }
            if (filter.covers(person.admissionDate())) {
                movements.add(new Movement(person, true, null, headcountStart, headcountEnd));
            }
            Offboarding dismissal = dismissals.get(person.id());
            if (dismissal != null) {
                movements.add(new Movement(person, false, dismissal, headcountStart, headcountEnd));
            }
        }
        int start = headcountStart;
        int end = headcountEnd;
        return movements.stream().map(m -> new Movement(m.person(), m.admission(), m.dismissal(), start, end)).toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<Movement> rows) {
        List<Movement> admissions = rows.stream().filter(Movement::admission)
                .sorted((a, b) -> a.person().admissionDate().compareTo(b.person().admissionDate())).toList();
        List<Movement> dismissals = rows.stream().filter(m -> !m.admission())
                .sorted((a, b) -> a.dismissal().getDismissalDate().compareTo(b.dismissal().getDismissalDate())).toList();
        int headStart = rows.isEmpty() ? 0 : rows.get(0).headcountStart();
        int headEnd = rows.isEmpty() ? 0 : rows.get(0).headcountEnd();
        double average = (headStart + headEnd) / 2.0;
        long voluntary = dismissals.stream().filter(m -> ReportLabels.voluntary(m.dismissal().getDismissalType())).count();
        String turnover = average == 0 ? "-"
                : String.format(ReportFormat.PT_BR, "%.1f%%", ((admissions.size() + dismissals.size()) / 2.0) / average * 100);
        return start(filter)
                .kpis(
                        Kpi.of("Quadro no início", String.valueOf(headStart)),
                        new Kpi("Admissões", String.valueOf(admissions.size()), ReportTone.SUCCESS),
                        new Kpi("Desligamentos", String.valueOf(dismissals.size()), dismissals.isEmpty() ? ReportTone.DEFAULT : ReportTone.ERROR),
                        Kpi.of("Quadro no fim", String.valueOf(headEnd)),
                        new Kpi("Turnover", turnover, ReportTone.PRIMARY))
                .section("Admissões", null)
                .table(
                        List.of(
                                Column.left("Colaborador", 2.2f),
                                Column.left("Departamento", 1.4f),
                                Column.left("Cargo", 1.6f),
                                Column.left("Contrato", 0.8f),
                                Column.center("Admissão", 0.8f)),
                        admissions.stream().map(m -> Row.of(
                                person(m.person().name(), m.person().code()),
                                Cell.muted(ReportFormat.orDash(m.person().department())),
                                Cell.of(ReportFormat.orDash(m.person().jobPosition())),
                                Cell.of(ReportLabels.contractType(m.person().contractType())),
                                Cell.strong(ReportFormat.date(m.person().admissionDate()), ReportTone.SUCCESS))).toList(),
                        "Nenhuma admissão no período.")
                .section("Desligamentos", voluntary + " voluntário(s) · " + (dismissals.size() - voluntary) + " pela empresa")
                .table(
                        List.of(
                                Column.left("Colaborador", 2.2f),
                                Column.left("Departamento", 1.4f),
                                Column.left("Cargo", 1.6f),
                                Column.left("Tipo", 1.2f),
                                Column.center("Desligamento", 0.9f)),
                        dismissals.stream().map(m -> Row.of(
                                person(m.person().name(), m.person().code()),
                                Cell.muted(ReportFormat.orDash(m.person().department())),
                                Cell.of(ReportFormat.orDash(m.person().jobPosition())),
                                Cell.of(ReportLabels.dismissalType(m.dismissal().getDismissalType())),
                                Cell.strong(ReportFormat.date(m.dismissal().getDismissalDate()), ReportTone.ERROR))).toList(),
                        "Nenhum desligamento no período.")
                .cards(new Card("Como calculamos", List.of(
                        CardLine.of("Quadro médio", String.format(ReportFormat.PT_BR, "%.1f", average)),
                        CardLine.of("Movimentação média", String.format(ReportFormat.PT_BR, "%.1f", (admissions.size() + dismissals.size()) / 2.0)),
                        new CardLine("Turnover", turnover, ReportTone.PRIMARY))))
                .note("Turnover = média entre admissões e desligamentos dividida pelo quadro médio do período "
                        + "(quadro no início + quadro no fim, dividido por 2).");
    }

    /** Uma entrada ou saida; o quadro do inicio/fim vai junto para o resumo. */
    public record Movement(Person person, boolean admission, Offboarding dismissal, int headcountStart, int headcountEnd) {}
}
