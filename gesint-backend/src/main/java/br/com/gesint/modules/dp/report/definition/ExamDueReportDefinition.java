package br.com.gesint.modules.dp.report.definition;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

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
import br.com.gesint.modules.dp.occupationalexam.exam.entity.OccupationalExam;
import br.com.gesint.modules.dp.occupationalexam.exam.entity.OccupationalExamTypeEnum;
import br.com.gesint.modules.dp.occupationalexam.exam.repository.OccupationalExamRepository;

/** ASO vencidos ou que vencem ate o fim do periodo (ultimo exame de cada colaborador ativo). */
@Component
public class ExamDueReportDefinition extends BaseCatalogReport<OccupationalExam> {

    private final ReportPeople people;
    private final OccupationalExamRepository examRepository;

    public ExamDueReportDefinition(ReportPeople people, OccupationalExamRepository examRepository) {
        super("dp", "exams-due", "occupationalexam:read");
        this.people = people;
        this.examRepository = examRepository;
    }

    @Override
    public String title() {
        return "ASO vencidos e a vencer";
    }

    @Override
    protected String slug() {
        return "aso-a-vencer";
    }

    @Override
    protected String description() {
        return "Exames periódicos a convocar";
    }

    @Override
    @Transactional(readOnly = true)
    public List<OccupationalExam> load(ReportFilterDto filter) {
        LocalDate today = LocalDate.now(ReportFormat.ZONE);
        ReportPeople.Directory directory = people.load();
        Map<UUID, OccupationalExam> latest = new HashMap<>();
        for (OccupationalExam exam : examRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED)) {
            if (exam.getDueDate() == null || exam.getExamType() == OccupationalExamTypeEnum.DEMISSIONAL) {
                continue;
            }
            latest.merge(exam.getCollaboratorId(), exam, (a, b) -> a.getDueDate().isAfter(b.getDueDate()) ? a : b);
        }
        return latest.values().stream()
                .filter(e -> filter.matchesCollaborator(e.getCollaboratorId()))
                .filter(e -> {
                    Person person = directory.get(e.getCollaboratorId());
                    return person != null && person.active(today);
                })
                .filter(e -> !e.getDueDate().isAfter(filter.getEndDate()))
                .sorted((a, b) -> a.getDueDate().compareTo(b.getDueDate()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ReportDocument document(ReportFilterDto filter, List<OccupationalExam> rows) {
        LocalDate today = LocalDate.now(ReportFormat.ZONE);
        ReportPeople.Directory directory = people.load();
        long overdue = rows.stream().filter(e -> e.getDueDate().isBefore(today)).count();
        return start(filter)
                .subtitle("Vencimento até " + ReportFormat.date(filter.getEndDate()) + " · " + description())
                .kpis(
                        new Kpi("Vencidos", String.valueOf(overdue), ReportTone.forCount(overdue, ReportTone.ERROR)),
                        new Kpi("A vencer", String.valueOf(rows.size() - overdue), ReportTone.forCount(rows.size() - overdue, ReportTone.WARNING)),
                        Kpi.of("Total a convocar", String.valueOf(rows.size())))
                .table(
                        List.of(
                                Column.left("Colaborador", 2.1f),
                                Column.left("Cargo", 1.5f),
                                Column.left("Último exame", 1.1f),
                                Column.center("Data", 0.75f),
                                Column.center("Vencimento", 0.8f),
                                Column.left("Situação", 1.1f)),
                        rows.stream().map(e -> {
                            Person person = directory.get(e.getCollaboratorId());
                            long days = ChronoUnit.DAYS.between(today, e.getDueDate());
                            return Row.of(
                                    person(person.name(), person.code()),
                                    Cell.muted(ReportFormat.orDash(person.jobPosition())),
                                    Cell.of(ReportLabels.examType(e.getExamType())),
                                    Cell.of(ReportFormat.date(OccupationalExamReportDefinition.examDate(e))),
                                    Cell.strong(ReportFormat.date(e.getDueDate()), ReportTone.DEFAULT),
                                    days < 0
                                            ? Cell.strong("Vencido há " + (-days) + " dias", ReportTone.ERROR)
                                            : Cell.strong(days == 0 ? "Vence hoje" : "Vence em " + days + " dias", ReportTone.WARNING));
                        }).toList(),
                        "Nenhum ASO vencido ou a vencer até o fim do período.")
                .note("O exame periódico segue a periodicidade do PCMSO (NR-7, item 7.5.8). Colaborador com ASO vencido "
                        + "deixa a empresa sujeita a autuação.");
    }
}
