package br.com.gesint.modules.dp.report.definition;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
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
import br.com.gesint.modules.rh.report.support.ReportPeople;
import br.com.gesint.modules.rh.report.support.ReportPeople.Person;
import br.com.gesint.modules.rh.person.contract.entity.ContractTypeEnum;
import br.com.gesint.modules.rh.person.leave.entity.LeaveAbsenceStatusEnum;
import br.com.gesint.modules.rh.person.leave.entity.LeaveRequest;
import br.com.gesint.modules.rh.person.leave.entity.LeaveTypeEnum;
import br.com.gesint.modules.rh.person.leave.entity.VacationReviewStatusEnum;
import br.com.gesint.modules.rh.person.leave.repository.LeaveRequestRepository;

/**
 * Saldo de ferias por periodo aquisitivo: vencidas (prazo concessivo estourado), a vencer e em
 * aquisicao. Considera os ultimos periodos (2 anos) para nao arrastar historico legado.
 */
@Component
public class VacationBalanceReportDefinition extends BaseCatalogReport<VacationBalanceReportDefinition.Balance> {

    /** Contratos com direito a ferias CLT. */
    private static final Set<ContractTypeEnum> ENTITLED =
            EnumSet.of(ContractTypeEnum.CLT, ContractTypeEnum.APPRENTICE, ContractTypeEnum.INTERMITTENT);
    private static final int DAYS_PER_PERIOD = 30;
    private static final int SOON_DAYS = 60;

    private final ReportPeople people;
    private final LeaveRequestRepository leaveRepository;

    public VacationBalanceReportDefinition(ReportPeople people, LeaveRequestRepository leaveRepository) {
        super("dp", "vacation-balance", "leave:read");
        this.people = people;
        this.leaveRepository = leaveRepository;
    }

    @Override
    public String title() {
        return "Férias vencidas e a vencer";
    }

    @Override
    protected String slug() {
        return "saldo-de-ferias";
    }

    @Override
    protected String description() {
        return "Saldo por período aquisitivo";
    }

    @Override
    public boolean requiresPeriod() {
        return false;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Balance> load(ReportFilterDto filter) {
        LocalDate today = LocalDate.now(ReportFormat.ZONE);
        Map<UUID, List<LeaveRequest>> taken = new HashMap<>();
        for (LeaveRequest leave : leaveRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED)) {
            if (leave.getLeaveType() == LeaveTypeEnum.VACATION
                    && leave.getAbsenceStatus() != LeaveAbsenceStatusEnum.CANCELLED
                    && leave.getReviewStatus() != VacationReviewStatusEnum.REJECTED) {
                taken.computeIfAbsent(leave.getCollaboratorId(), id -> new ArrayList<>()).add(leave);
            }
        }
        List<Balance> balances = new ArrayList<>();
        for (Person person : people.load().all()) {
            if (!person.active(today) || !ENTITLED.contains(person.contractType()) || !filter.matchesCollaborator(person.id())) {
                continue;
            }
            List<LeaveRequest> vacations = taken.getOrDefault(person.id(), List.of());
            for (LocalDate start = person.admissionDate(); !start.isAfter(today); start = start.plusYears(1)) {
                LocalDate end = start.plusYears(1).minusDays(1);
                if (end.isBefore(today.minusYears(2))) {
                    continue;
                }
                LocalDate periodStart = start;
                int used = vacations.stream()
                        .filter(l -> periodStart.equals(l.getAcquisitionPeriodStart()))
                        .mapToInt(l -> value(l.getDurationDays()) + value(l.getPecuniaryAllowanceDays()))
                        .sum();
                boolean accruing = !end.isBefore(today);
                int entitled = accruing
                        ? (int) Math.min(DAYS_PER_PERIOD, Math.floor(ChronoUnit.MONTHS.between(start, today) * 2.5))
                        : DAYS_PER_PERIOD;
                int remaining = Math.max(entitled - used, 0);
                if (remaining == 0) {
                    continue;
                }
                balances.add(new Balance(person, start, end, end.plusYears(1), used, remaining, accruing));
            }
        }
        balances.sort((a, b) -> a.deadline().compareTo(b.deadline()));
        return balances;
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<Balance> rows) {
        LocalDate today = LocalDate.now(ReportFormat.ZONE);
        long overdue = rows.stream().filter(b -> !b.accruing() && b.deadline().isBefore(today)).count();
        long soon = rows.stream().filter(b -> !b.accruing() && !b.deadline().isBefore(today)
                && ChronoUnit.DAYS.between(today, b.deadline()) <= SOON_DAYS).count();
        long open = rows.stream().filter(b -> !b.accruing()).count();
        return start(filter)
                .subtitle("Posição em " + ReportFormat.date(today) + " · " + description())
                .landscape()
                .kpis(
                        new Kpi("Férias vencidas", String.valueOf(overdue), ReportTone.forCount(overdue, ReportTone.ERROR)),
                        new Kpi("Vencem em até 60 dias", String.valueOf(soon), ReportTone.forCount(soon, ReportTone.WARNING)),
                        Kpi.of("Períodos a gozar", String.valueOf(open)),
                        Kpi.of("Em aquisição", String.valueOf(rows.size() - open)))
                .table(
                        List.of(
                                Column.left("Colaborador", 2f),
                                Column.left("Departamento", 1.3f),
                                Column.center("Admissão", 0.75f),
                                Column.left("Período aquisitivo", 1.4f),
                                Column.center("Limite para gozo", 0.95f),
                                Column.right("Usados", 0.6f),
                                Column.right("Saldo", 0.6f),
                                Column.left("Situação", 1.1f)),
                        rows.stream().map(b -> Row.of(
                                person(b.person().name(), b.person().code()),
                                Cell.muted(ReportFormat.orDash(b.person().department())),
                                Cell.of(ReportFormat.date(b.person().admissionDate())),
                                Cell.muted(ReportFormat.period(b.start(), b.end())),
                                Cell.of(b.accruing() ? "-" : ReportFormat.date(b.deadline())),
                                Cell.of(String.valueOf(b.used())),
                                Cell.strong(b.remaining() + " dias", ReportTone.DEFAULT),
                                situation(b, today))).toList(),
                        "Nenhum saldo de férias pendente.")
                .note("Cada 12 meses de trabalho dão 30 dias de férias, a gozar nos 12 meses seguintes (CLT, arts. 130 e 134). "
                        + "Férias fora do prazo são pagas em dobro (art. 137). Em aquisição: 2,5 dias por mês completo, "
                        + "sem descontar faltas. Considera férias lançadas no sistema com o período aquisitivo informado.");
    }

    private static Cell situation(Balance balance, LocalDate today) {
        if (balance.accruing()) {
            return Cell.strong("Em aquisição", ReportTone.INFO);
        }
        if (balance.deadline().isBefore(today)) {
            return Cell.strong("Vencida", ReportTone.ERROR);
        }
        long days = ChronoUnit.DAYS.between(today, balance.deadline());
        return days <= SOON_DAYS
                ? Cell.strong("Vence em " + days + " dias", ReportTone.WARNING)
                : Cell.strong("A gozar", ReportTone.SUCCESS);
    }

    private static int value(Integer days) {
        return days == null ? 0 : days;
    }

    /** Saldo de um periodo aquisitivo. */
    public record Balance(Person person, LocalDate start, LocalDate end, LocalDate deadline, int used, int remaining,
            boolean accruing) {}
}
