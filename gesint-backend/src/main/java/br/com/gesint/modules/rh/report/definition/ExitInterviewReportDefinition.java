package br.com.gesint.modules.rh.report.definition;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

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
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.rh.report.support.ReportLabels;
import br.com.gesint.modules.rh.person.exitinterview.entity.ExitInterview;
import br.com.gesint.modules.rh.person.exitinterview.entity.ExitInterviewRehireAnswerEnum;
import br.com.gesint.modules.rh.person.exitinterview.entity.ExitInterviewStatusEnum;
import br.com.gesint.modules.rh.person.exitinterview.repository.ExitInterviewRepository;

/** Entrevistas de desligamento do periodo: motivos de saida, recomendacao e recontratacao. */
@Component
public class ExitInterviewReportDefinition extends BaseCatalogReport<ExitInterview> {

    private final ExitInterviewRepository interviewRepository;

    public ExitInterviewReportDefinition(ExitInterviewRepository interviewRepository) {
        super("rh", "exit-interviews", "exitinterview:read");
        this.interviewRepository = interviewRepository;
    }

    @Override
    public String title() {
        return "Entrevistas de desligamento";
    }

    @Override
    protected String slug() {
        return "entrevistas-de-desligamento";
    }

    @Override
    protected String description() {
        return "Motivos de saída e percepção da empresa";
    }

    @Override
    @Transactional(readOnly = true)
    public List<ExitInterview> load(ReportFilterDto filter) {
        return interviewRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(i -> i.getInterviewStatus() != ExitInterviewStatusEnum.CANCELED)
                .filter(i -> filter.covers(i.getInterviewDate()) && filter.matchesCollaborator(i.getCollaboratorId()))
                .sorted((a, b) -> a.getInterviewDate().compareTo(b.getInterviewDate()))
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<ExitInterview> rows) {
        List<ExitInterview> done = rows.stream().filter(i -> i.getInterviewStatus() == ExitInterviewStatusEnum.COMPLETED).toList();
        long recommend = done.stream().filter(i -> Boolean.TRUE.equals(i.getWouldRecommend())).count();
        long wouldReturn = done.stream().filter(i -> i.getWouldReturn() == ExitInterviewRehireAnswerEnum.YES).count();
        Map<String, Long> reasons = done.stream()
                .collect(Collectors.groupingBy(i -> ReportLabels.exitReason(i.getMainReason()), Collectors.counting()))
                .entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue, (a, b) -> a, LinkedHashMap::new));
        String topReason = reasons.isEmpty() ? "-" : reasons.keySet().iterator().next();
        return start(filter)
                .landscape()
                .kpis(
                        Kpi.of("Entrevistas", String.valueOf(rows.size())),
                        new Kpi("Concluídas", String.valueOf(done.size()), ReportTone.SUCCESS),
                        new Kpi("Recomendariam a empresa", ReportFormat.percent(recommend, done.size()), ReportTone.PRIMARY),
                        Kpi.of("Voltariam", ReportFormat.percent(wouldReturn, done.size())),
                        Kpi.of("Principal motivo", topReason))
                .table(
                        List.of(
                                Column.center("Data", 0.7f),
                                Column.left("Colaborador", 1.8f),
                                Column.left("Departamento", 1.2f),
                                Column.right("Tempo de casa", 0.8f),
                                Column.left("Motivo principal", 1.3f),
                                Column.center("Recomendaria", 0.8f),
                                Column.center("Voltaria", 0.6f),
                                Column.center("Recontrataríamos", 0.9f),
                                Column.left("Situação", 0.8f)),
                        rows.stream().map(i -> Row.of(
                                Cell.of(ReportFormat.date(i.getInterviewDate())),
                                person(i.getCollaboratorName(), null).withSuffix(i.getJobPositionName()),
                                Cell.muted(ReportFormat.orDash(i.getDepartmentName())),
                                Cell.of(tenure(i.getTenureDays())),
                                Cell.of(ReportLabels.exitReason(i.getMainReason())),
                                Cell.of(i.getWouldRecommend() == null ? "-" : i.getWouldRecommend() ? "Sim" : "Não"),
                                Cell.of(ReportLabels.rehire(i.getWouldReturn())),
                                Cell.of(ReportLabels.rehire(i.getCompanyWouldRehire())),
                                i.getInterviewStatus() == ExitInterviewStatusEnum.COMPLETED
                                        ? Cell.strong("Concluída", ReportTone.SUCCESS)
                                        : Cell.strong("Pendente", ReportTone.WARNING))).toList(),
                        "Nenhuma entrevista de desligamento no período.")
                .cards(new Card("Motivos de saída", reasons.entrySet().stream()
                        .map(e -> CardLine.of(e.getKey(), e.getValue() + " · " + ReportFormat.percent(e.getValue(), done.size())))
                        .toList()))
                .note("Percentuais calculados sobre as entrevistas concluídas.");
    }

    private static String tenure(Integer days) {
        if (days == null) {
            return "-";
        }
        int years = days / 365;
        int months = (days % 365) / 30;
        return years > 0 ? years + "a " + months + "m" : months > 0 ? months + " meses" : days + " dias";
    }
}
