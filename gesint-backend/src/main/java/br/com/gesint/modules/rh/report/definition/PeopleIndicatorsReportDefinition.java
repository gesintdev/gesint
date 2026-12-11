package br.com.gesint.modules.rh.report.definition;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.report.BaseCatalogReport;
import br.com.gesint.core.report.ReportBlock.Card;
import br.com.gesint.core.report.ReportBlock.CardLine;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.rh.report.support.ReportLabels;
import br.com.gesint.modules.dp.offboarding.entity.Offboarding;
import br.com.gesint.modules.dp.offboarding.repository.OffboardingRepository;
import br.com.gesint.modules.rh.person.developmentplan.entity.DevelopmentPlanStatusEnum;
import br.com.gesint.modules.rh.person.developmentplan.repository.DevelopmentPlanRepository;
import br.com.gesint.modules.rh.person.leave.entity.LeaveAbsenceStatusEnum;
import br.com.gesint.modules.rh.person.leave.entity.LeaveTypeEnum;
import br.com.gesint.modules.rh.person.leave.repository.LeaveRequestRepository;
import br.com.gesint.modules.rh.report.support.ReportPeople;
import br.com.gesint.modules.rh.report.support.ReportPeople.Person;

/** Painel de indicadores de pessoas do periodo: quadro, turnover, tempo de casa, ausencias e PDI. */
@Component
public class PeopleIndicatorsReportDefinition extends BaseCatalogReport<PeopleIndicatorsReportDefinition.Indicators> {

    private final ReportPeople people;
    private final OffboardingRepository offboardingRepository;
    private final LeaveRequestRepository leaveRepository;
    private final DevelopmentPlanRepository planRepository;

    public PeopleIndicatorsReportDefinition(
            ReportPeople people,
            OffboardingRepository offboardingRepository,
            LeaveRequestRepository leaveRepository,
            DevelopmentPlanRepository planRepository) {
        super("rh", "people-indicators", "collaborator:read");
        this.people = people;
        this.offboardingRepository = offboardingRepository;
        this.leaveRepository = leaveRepository;
        this.planRepository = planRepository;
    }

    @Override
    public String title() {
        return "Indicadores de pessoas";
    }

    @Override
    protected String slug() {
        return "indicadores-de-pessoas";
    }

    @Override
    protected String description() {
        return "Resumo dos principais indicadores de RH";
    }

    @Override
    @Transactional(readOnly = true)
    public List<Indicators> load(ReportFilterDto filter) {
        List<Person> all = people.load().all();
        LocalDate start = filter.getStartDate();
        LocalDate end = filter.getEndDate();
        int headStart = (int) all.stream().filter(p -> p.employedOn(start)).count();
        List<Person> atEnd = all.stream().filter(p -> p.employedOn(end)).toList();
        int admissions = (int) all.stream().filter(p -> filter.covers(p.admissionDate())).count();
        List<Offboarding> dismissals = offboardingRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(o -> filter.covers(o.getDismissalDate())).toList();
        int voluntary = (int) dismissals.stream().filter(o -> ReportLabels.voluntary(o.getDismissalType())).count();
        double tenureMonths = atEnd.stream().mapToLong(p -> ChronoUnit.MONTHS.between(p.admissionDate(), end)).average().orElse(0);
        int leaveDays = leaveRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(l -> l.getLeaveType() != LeaveTypeEnum.VACATION && l.getAbsenceStatus() != LeaveAbsenceStatusEnum.CANCELLED)
                .filter(l -> filter.overlaps(l.getStartDate(), l.getEndDate()))
                .mapToInt(l -> (int) ChronoUnit.DAYS.between(
                        l.getStartDate().isBefore(start) ? start : l.getStartDate(),
                        (l.getEndDate() == null || l.getEndDate().isAfter(end) ? end : l.getEndDate()).plusDays(1)))
                .sum();
        int activePlans = (int) planRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(p -> p.getPlanStatus() != DevelopmentPlanStatusEnum.DRAFT && p.getPlanStatus() != DevelopmentPlanStatusEnum.CANCELED)
                .filter(p -> filter.overlaps(p.getStartDate(), p.getEndDate())).count();
        long female = atEnd.stream().filter(p -> "Feminino".equals(ReportLabels.gender(p.gender()))).count();
        return List.of(new Indicators(headStart, atEnd.size(), admissions, dismissals.size(), voluntary, tenureMonths,
                leaveDays, activePlans, female));
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<Indicators> rows) {
        Indicators i = rows.get(0);
        double average = (i.headStart() + i.headEnd()) / 2.0;
        long days = ChronoUnit.DAYS.between(filter.getStartDate(), filter.getEndDate()) + 1;
        String turnover = average == 0 ? "-"
                : String.format(ReportFormat.PT_BR, "%.1f%%", ((i.admissions() + i.dismissals()) / 2.0) / average * 100);
        String voluntaryTurnover = average == 0 ? "-"
                : String.format(ReportFormat.PT_BR, "%.1f%%", i.voluntary() / average * 100);
        String absence = average == 0 ? "-"
                : String.format(ReportFormat.PT_BR, "%.1f%%", i.leaveDays() / (average * days) * 100);
        return start(filter)
                .kpis(
                        new Kpi("Quadro no fim", String.valueOf(i.headEnd()), ReportTone.PRIMARY),
                        new Kpi("Turnover", turnover, ReportTone.DEFAULT),
                        Kpi.of("Tempo médio de casa", String.format(ReportFormat.PT_BR, "%.1f anos", i.tenureMonths() / 12)),
                        Kpi.of("PDIs vigentes", String.valueOf(i.activePlans())))
                .cards(
                        new Card("Quadro e movimentação", List.of(
                                CardLine.of("Quadro no início", String.valueOf(i.headStart())),
                                new CardLine("Admissões", String.valueOf(i.admissions()), ReportTone.SUCCESS),
                                new CardLine("Desligamentos", String.valueOf(i.dismissals()), i.dismissals() > 0 ? ReportTone.ERROR : ReportTone.DEFAULT),
                                CardLine.of("Quadro no fim", String.valueOf(i.headEnd())),
                                CardLine.of("Mulheres no quadro", ReportFormat.percent(i.female(), i.headEnd())))),
                        new Card("Rotatividade e ausências", List.of(
                                CardLine.of("Turnover geral", turnover),
                                CardLine.of("Turnover voluntário", voluntaryTurnover),
                                CardLine.of("Pedidos de demissão", String.valueOf(i.voluntary())),
                                CardLine.of("Dias de afastamento", String.valueOf(i.leaveDays())),
                                CardLine.of("Taxa de afastamento", absence))))
                .note("Turnover = média entre admissões e desligamentos sobre o quadro médio. Turnover voluntário considera só "
                        + "pedidos de demissão. Taxa de afastamento = dias de afastamento (sem férias) sobre os dias-pessoa do período.");
    }

    /** Indicadores consolidados do periodo. */
    public record Indicators(int headStart, int headEnd, int admissions, int dismissals, int voluntary, double tenureMonths,
            int leaveDays, int activePlans, long female) {}
}
