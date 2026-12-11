package br.com.gesint.modules.dp.report.definition;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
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
import br.com.gesint.modules.rh.person.contract.entity.ContractTypeEnum;

/** Quadro de pessoal atual por departamento e cargo, com tipo de contrato e genero. */
@Component
public class HeadcountReportDefinition extends BaseCatalogReport<Person> {

    private final ReportPeople people;

    public HeadcountReportDefinition(ReportPeople people) {
        super("dp", "headcount", "collaborator:read");
        this.people = people;
    }

    @Override
    public String title() {
        return "Quadro de pessoal";
    }

    @Override
    protected String slug() {
        return "quadro-de-pessoal";
    }

    @Override
    protected String description() {
        return "Colaboradores ativos por departamento e cargo";
    }

    @Override
    public boolean requiresPeriod() {
        return false;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Person> load(ReportFilterDto filter) {
        LocalDate today = LocalDate.now(ReportFormat.ZONE);
        return people.load().all().stream().filter(person -> person.active(today)).toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<Person> rows) {
        Map<String, List<Person>> byPosition = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        for (Person person : rows) {
            String key = ReportFormat.orDash(person.department()) + "\u0000" + ReportFormat.orDash(person.jobPosition());
            byPosition.computeIfAbsent(key, k -> new ArrayList<>()).add(person);
        }
        List<Row> table = new ArrayList<>();
        String lastDepartment = null;
        for (Map.Entry<String, List<Person>> entry : byPosition.entrySet()) {
            String[] parts = entry.getKey().split("\u0000", 2);
            List<Person> group = entry.getValue();
            boolean first = !parts[0].equals(lastDepartment);
            lastDepartment = parts[0];
            table.add(Row.of(
                    first ? Cell.strong(parts[0], ReportTone.DEFAULT) : Cell.of(""),
                    Cell.of(parts[1]),
                    Cell.strong(String.valueOf(group.size()), ReportTone.DEFAULT),
                    Cell.of(count(group, ContractTypeEnum.CLT)),
                    Cell.of(count(group, ContractTypeEnum.PJ)),
                    Cell.of(count(group, ContractTypeEnum.INTERN)),
                    Cell.of(count(group, ContractTypeEnum.APPRENTICE)),
                    Cell.of(count(group, ContractTypeEnum.INTERMITTENT))));
        }
        Map<String, Long> byDepartment = rows.stream()
                .collect(Collectors.groupingBy(p -> ReportFormat.orDash(p.department()), TreeMap::new, Collectors.counting()));
        Map<String, Long> byGender = rows.stream()
                .collect(Collectors.groupingBy(p -> ReportLabels.gender(p.gender()), TreeMap::new, Collectors.counting()));
        long departments = byDepartment.size();
        long positions = rows.stream().map(p -> ReportFormat.orDash(p.jobPosition())).distinct().count();
        return start(filter)
                .subtitle("Posição em " + ReportFormat.date(LocalDate.now(ReportFormat.ZONE)) + " · " + description())
                .kpis(
                        new Kpi("Colaboradores ativos", String.valueOf(rows.size()), ReportTone.PRIMARY),
                        Kpi.of("Departamentos", String.valueOf(departments)),
                        Kpi.of("Cargos ocupados", String.valueOf(positions)),
                        Kpi.of("CLT", count(rows, ContractTypeEnum.CLT)))
                .table(
                        List.of(
                                Column.left("Departamento", 1.6f),
                                Column.left("Cargo", 1.8f),
                                Column.center("Total", 0.6f),
                                Column.center("CLT", 0.5f),
                                Column.center("PJ", 0.5f),
                                Column.center("Estágio", 0.6f),
                                Column.center("Aprendiz", 0.7f),
                                Column.center("Intermitente", 0.8f)),
                        table,
                        "Nenhum colaborador ativo.")
                .cards(
                        new Card("Por departamento", lines(byDepartment, rows.size())),
                        new Card("Por gênero", lines(byGender, rows.size())));
    }

    private static List<CardLine> lines(Map<String, Long> counts, int total) {
        return counts.entrySet().stream()
                .map(e -> CardLine.of(e.getKey(), e.getValue() + " · " + ReportFormat.percent(e.getValue(), total)))
                .toList();
    }

    private static String count(List<Person> group, ContractTypeEnum type) {
        return String.valueOf(group.stream().filter(p -> p.contractType() == type).count());
    }
}
