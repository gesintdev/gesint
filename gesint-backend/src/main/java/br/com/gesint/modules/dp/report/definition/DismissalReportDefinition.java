package br.com.gesint.modules.dp.report.definition;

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
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.dp.offboarding.entity.Offboarding;
import br.com.gesint.modules.dp.offboarding.repository.OffboardingRepository;

/** Desligamentos do periodo: tipo, aviso previo, motivo eSocial e situacao do processo. */
@Component
public class DismissalReportDefinition extends BaseCatalogReport<Offboarding> {

    private final ReportPeople people;
    private final OffboardingRepository offboardingRepository;

    public DismissalReportDefinition(ReportPeople people, OffboardingRepository offboardingRepository) {
        super("dp", "dismissals", "offboarding:read");
        this.people = people;
        this.offboardingRepository = offboardingRepository;
    }

    @Override
    public String title() {
        return "Desligamentos";
    }

    @Override
    protected String slug() {
        return "desligamentos";
    }

    @Override
    protected String description() {
        return "Rescisões, aviso prévio e motivo";
    }

    @Override
    @Transactional(readOnly = true)
    public List<Offboarding> load(ReportFilterDto filter) {
        return offboardingRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(o -> filter.covers(o.getDismissalDate()) && filter.matchesCollaborator(o.getCollaboratorId()))
                .sorted((a, b) -> a.getDismissalDate().compareTo(b.getDismissalDate()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ReportDocument document(ReportFilterDto filter, List<Offboarding> rows) {
        ReportPeople.Directory directory = people.load();
        long completed = rows.stream().filter(o -> o.getCompletedAt() != null).count();
        long voluntary = rows.stream().filter(o -> ReportLabels.voluntary(o.getDismissalType())).count();
        Map<String, Long> byType = rows.stream().collect(
                Collectors.groupingBy(o -> ReportLabels.dismissalType(o.getDismissalType()), TreeMap::new, Collectors.counting()));
        return start(filter)
                .landscape()
                .kpis(
                        Kpi.of("Desligamentos", String.valueOf(rows.size())),
                        Kpi.of("Pedidos de demissão", String.valueOf(voluntary)),
                        Kpi.of("Pela empresa", String.valueOf(rows.size() - voluntary)),
                        new Kpi("Processos concluídos", String.valueOf(completed), ReportTone.SUCCESS),
                        new Kpi("Em andamento", String.valueOf(rows.size() - completed),
                                rows.size() - completed > 0 ? ReportTone.WARNING : ReportTone.DEFAULT))
                .table(
                        List.of(
                                Column.left("Colaborador", 2f),
                                Column.left("Cargo", 1.4f),
                                Column.center("Desligamento", 0.85f),
                                Column.center("Último dia", 0.8f),
                                Column.left("Tipo", 1.2f),
                                Column.left("Aviso prévio", 1.3f),
                                Column.left("Motivo eSocial", 1.8f),
                                Column.left("Situação", 0.9f)),
                        rows.stream().map(o -> {
                            Person person = directory.get(o.getCollaboratorId());
                            String notice = ReportLabels.noticeType(o.getNoticeType())
                                    + (o.getNoticeDays() != null && o.getNoticeDays() > 0 ? " · " + o.getNoticeDays() + " dias" : "");
                            return Row.of(
                                    person == null ? Cell.of("-") : person(person.name(), person.code()),
                                    Cell.muted(person == null ? "-" : ReportFormat.orDash(person.jobPosition())),
                                    Cell.of(ReportFormat.date(o.getDismissalDate())),
                                    Cell.of(ReportFormat.date(o.getLastWorkDay())),
                                    Cell.of(ReportLabels.dismissalType(o.getDismissalType())),
                                    Cell.of(notice),
                                    Cell.muted(ReportFormat.orDash(o.getEsocialDismissalReasonLabel())),
                                    o.getCompletedAt() != null
                                            ? Cell.strong("Concluído", ReportTone.SUCCESS)
                                            : Cell.strong("Em andamento", ReportTone.WARNING));
                        }).toList(),
                        "Nenhum desligamento no período.")
                .cards(new Card("Por tipo de desligamento", byType.entrySet().stream()
                        .map(e -> CardLine.of(e.getKey(), String.valueOf(e.getValue()))).toList()));
    }
}
