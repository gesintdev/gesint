package br.com.gesint.modules.dp.report.definition;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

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
import br.com.gesint.modules.rh.report.support.ReportPeople;
import br.com.gesint.modules.rh.report.support.ReportPeople.Person;
import br.com.gesint.core.report.ReportBlock.Card;
import br.com.gesint.core.report.ReportBlock.CardLine;
import br.com.gesint.modules.dp.occupationalexam.exam.entity.OccupationalExam;
import br.com.gesint.modules.dp.occupationalexam.exam.entity.OccupationalExamResultEnum;
import br.com.gesint.modules.dp.occupationalexam.exam.repository.OccupationalExamRepository;

/** Exames ocupacionais (ASO) do periodo, por tipo, com resultado e vencimento. Sem CID. */
@Component
public class OccupationalExamReportDefinition extends BaseCatalogReport<OccupationalExam> {

    private final ReportPeople people;
    private final OccupationalExamRepository examRepository;

    public OccupationalExamReportDefinition(ReportPeople people, OccupationalExamRepository examRepository) {
        super("dp", "occupational-exams", "occupationalexam:read");
        this.people = people;
        this.examRepository = examRepository;
    }

    @Override
    public String title() {
        return "Exames ocupacionais";
    }

    @Override
    protected String slug() {
        return "exames-ocupacionais";
    }

    @Override
    protected String description() {
        return "ASO realizados e agendados (PCMSO)";
    }

    @Override
    @Transactional(readOnly = true)
    public List<OccupationalExam> load(ReportFilterDto filter) {
        return examRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(e -> filter.covers(examDate(e)) && filter.matchesCollaborator(e.getCollaboratorId()))
                .sorted((a, b) -> examDate(a).compareTo(examDate(b)))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ReportDocument document(ReportFilterDto filter, List<OccupationalExam> rows) {
        ReportPeople.Directory directory = people.load();
        long fit = rows.stream().filter(e -> e.getResult() == OccupationalExamResultEnum.FIT).count();
        long unfit = rows.stream().filter(e -> e.getResult() == OccupationalExamResultEnum.UNFIT).count();
        long withoutResult = rows.size() - fit - unfit;
        Map<String, Long> byType = rows.stream().collect(
                Collectors.groupingBy(e -> ReportLabels.examType(e.getExamType()), TreeMap::new, Collectors.counting()));
        return start(filter)
                .landscape()
                .kpis(
                        Kpi.of("Exames", String.valueOf(rows.size())),
                        new Kpi("Aptos", String.valueOf(fit), ReportTone.SUCCESS),
                        new Kpi("Inaptos", String.valueOf(unfit), ReportTone.forCount(unfit, ReportTone.ERROR)),
                        new Kpi("Sem resultado", String.valueOf(withoutResult), ReportTone.forCount(withoutResult, ReportTone.WARNING)))
                .table(
                        List.of(
                                Column.left("Data", 0.75f),
                                Column.left("Colaborador", 2f),
                                Column.left("Cargo", 1.4f),
                                Column.left("Tipo", 1.1f),
                                Column.left("Situação", 1.2f),
                                Column.left("Resultado", 0.7f),
                                Column.center("Emissão do ASO", 0.9f),
                                Column.center("Vencimento", 0.8f)),
                        rows.stream().map(e -> {
                            Person person = directory.get(e.getCollaboratorId());
                            return Row.of(
                                    Cell.of(ReportFormat.date(examDate(e))),
                                    person == null ? Cell.of("-") : person(person.name(), person.code()),
                                    Cell.muted(person == null ? "-" : ReportFormat.orDash(person.jobPosition())),
                                    Cell.of(ReportLabels.examType(e.getExamType())),
                                    Cell.muted(ReportLabels.examStatus(e.getLifecycleStatus())),
                                    Cell.strong(ReportLabels.examResult(e.getResult()), e.getResult() == null ? ReportTone.MUTED
                                            : e.getResult() == OccupationalExamResultEnum.FIT ? ReportTone.SUCCESS : ReportTone.ERROR),
                                    Cell.of(ReportFormat.date(e.getAsoIssueDate())),
                                    Cell.of(ReportFormat.date(e.getDueDate())));
                        }).toList(),
                        "Nenhum exame ocupacional no período.")
                .cards(new Card("Por tipo de exame", byType.entrySet().stream()
                        .map(t -> CardLine.of(t.getKey(), String.valueOf(t.getValue()))).toList()))
                .note("Exames previstos na NR-7 (PCMSO). O relatório não mostra CID nem observações clínicas (LGPD, dado sensível).");
    }

    /** Data do exame: clinico, emissao do ASO ou agendamento, nessa ordem. */
    static LocalDate examDate(OccupationalExam exam) {
        if (exam.getClinicalExamDate() != null) {
            return exam.getClinicalExamDate();
        }
        if (exam.getAsoIssueDate() != null) {
            return exam.getAsoIssueDate();
        }
        return exam.getScheduledDate() != null ? exam.getScheduledDate() : exam.getCreatedAt().toLocalDate();
    }
}
