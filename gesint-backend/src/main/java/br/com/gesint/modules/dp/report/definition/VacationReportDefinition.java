package br.com.gesint.modules.dp.report.definition;

import java.util.List;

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
import br.com.gesint.modules.rh.person.leave.entity.LeaveAbsenceStatusEnum;
import br.com.gesint.modules.rh.person.leave.entity.LeaveRequest;
import br.com.gesint.modules.rh.person.leave.entity.LeaveTypeEnum;
import br.com.gesint.modules.rh.person.leave.entity.VacationReviewStatusEnum;
import br.com.gesint.modules.rh.person.leave.repository.LeaveRequestRepository;

/** Ferias que caem no periodo: periodo aquisitivo, gozo, abono pecuniario e aprovacao. */
@Component
public class VacationReportDefinition extends BaseCatalogReport<LeaveRequest> {

    private final ReportPeople people;
    private final LeaveRequestRepository leaveRepository;

    public VacationReportDefinition(ReportPeople people, LeaveRequestRepository leaveRepository) {
        super("dp", "vacations", "leave:read");
        this.people = people;
        this.leaveRepository = leaveRepository;
    }

    @Override
    public String title() {
        return "Férias no período";
    }

    @Override
    protected String slug() {
        return "ferias";
    }

    @Override
    protected String description() {
        return "Programação e gozo de férias";
    }

    @Override
    @Transactional(readOnly = true)
    public List<LeaveRequest> load(ReportFilterDto filter) {
        return leaveRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(l -> l.getLeaveType() == LeaveTypeEnum.VACATION)
                .filter(l -> l.getAbsenceStatus() != LeaveAbsenceStatusEnum.CANCELLED)
                .filter(l -> l.getReviewStatus() != VacationReviewStatusEnum.REJECTED)
                .filter(l -> filter.overlaps(l.getStartDate(), l.getEndDate()) && filter.matchesCollaborator(l.getCollaboratorId()))
                .sorted((a, b) -> a.getStartDate().compareTo(b.getStartDate()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ReportDocument document(ReportFilterDto filter, List<LeaveRequest> rows) {
        ReportPeople.Directory directory = people.load();
        long collaborators = rows.stream().map(LeaveRequest::getCollaboratorId).distinct().count();
        int days = rows.stream().mapToInt(l -> l.getDurationDays() == null ? 0 : l.getDurationDays()).sum();
        int allowance = rows.stream().mapToInt(l -> l.getPecuniaryAllowanceDays() == null ? 0 : l.getPecuniaryAllowanceDays()).sum();
        long pending = rows.stream().filter(l -> l.getReviewStatus() == VacationReviewStatusEnum.PENDING
                || l.getReviewStatus() == VacationReviewStatusEnum.RETURNED).count();
        return start(filter)
                .landscape()
                .kpis(
                        Kpi.of("Colaboradores", String.valueOf(collaborators)),
                        new Kpi("Dias de férias", String.valueOf(days), ReportTone.INFO),
                        Kpi.of("Dias de abono pecuniário", String.valueOf(allowance)),
                        new Kpi("Aguardando aprovação", String.valueOf(pending), ReportTone.forCount(pending, ReportTone.WARNING)))
                .table(
                        List.of(
                                Column.left("Colaborador", 2f),
                                Column.left("Departamento", 1.3f),
                                Column.left("Período aquisitivo", 1.4f),
                                Column.center("Início", 0.75f),
                                Column.center("Fim", 0.75f),
                                Column.right("Dias", 0.5f),
                                Column.right("Abono", 0.55f),
                                Column.left("Aprovação", 1.2f)),
                        rows.stream().map(l -> {
                            Person person = directory.get(l.getCollaboratorId());
                            String acquisition = l.getAcquisitionPeriodStart() == null ? "-"
                                    : ReportFormat.period(l.getAcquisitionPeriodStart(), l.getAcquisitionPeriodEnd());
                            boolean approved = l.getReviewStatus() == null || l.getReviewStatus() == VacationReviewStatusEnum.APPROVED;
                            return Row.of(
                                    person == null ? Cell.of("-") : person(person.name(), person.code()),
                                    Cell.muted(person == null ? "-" : ReportFormat.orDash(person.department())),
                                    Cell.muted(acquisition),
                                    Cell.of(ReportFormat.date(l.getStartDate())),
                                    Cell.of(ReportFormat.date(l.getEndDate())),
                                    Cell.strong(l.getDurationDays() == null ? "-" : String.valueOf(l.getDurationDays()), ReportTone.DEFAULT),
                                    Cell.of(l.getPecuniaryAllowanceDays() == null || l.getPecuniaryAllowanceDays() == 0
                                            ? "-" : String.valueOf(l.getPecuniaryAllowanceDays())),
                                    Cell.strong(l.getReviewStatus() == null ? "Aprovada" : ReportLabels.vacationReview(l.getReviewStatus()),
                                            approved ? ReportTone.SUCCESS : ReportTone.WARNING));
                        }).toList(),
                        "Nenhuma férias no período.")
                .note("Abono pecuniário: até 1/3 dos dias de férias convertidos em dinheiro (CLT, art. 143). "
                        + "O pagamento das férias deve ocorrer até 2 dias antes do início (CLT, art. 145).");
    }
}
