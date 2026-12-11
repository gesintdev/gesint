package br.com.gesint.modules.rh.report.definition;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.BaseCatalogReport;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.rh.person.leave.entity.LeaveAbsenceStatusEnum;
import br.com.gesint.modules.rh.report.support.ReportLabels;
import br.com.gesint.modules.rh.person.leave.entity.LeaveTypeEnum;
import br.com.gesint.modules.rh.person.leave.repository.LeaveRequestRepository;
import br.com.gesint.modules.rh.report.model.LeaveReportRow;

@Component
public class LeaveReportDefinition extends BaseCatalogReport<LeaveReportRow> {

    private static final Set<String> SYSTEMS = Set.of("dp", "rh");
    private static final String KEY = "leaves";
    private static final String AUTHORITY = "leave:export";
    private static final String DESCRIPTION = "Ausências e afastamentos (sem dados médicos sensíveis)";

    private final LeaveRequestRepository leaveRepository;
    private final CollaboratorRepository collaboratorRepository;

    public LeaveReportDefinition(
            LeaveRequestRepository leaveRepository, CollaboratorRepository collaboratorRepository) {
        super(SYSTEMS, KEY, AUTHORITY);
        this.leaveRepository = leaveRepository;
        this.collaboratorRepository = collaboratorRepository;
    }

    @Override
    public String title() {
        return "Afastamentos por Período";
    }

    @Override
    protected String slug() {
        return "afastamentos";
    }

    @Override
    protected String description() {
        return DESCRIPTION;
    }

    @Override
    @Transactional(readOnly = true)
    public List<LeaveReportRow> load(ReportFilterDto filter) {
        var leaves = leaveRepository.findAbsencesForReport(
                filter.getStartDate(),
                filter.getEndDate(),
                LeaveTypeEnum.VACATION,
                LeaveAbsenceStatusEnum.CANCELLED,
                StatusEnum.DELETED);
        Set<UUID> collaboratorIds =
                leaves.stream().map(leave -> leave.getCollaboratorId()).collect(Collectors.toSet());
        Map<UUID, Collaborator> collaborators = collaboratorRepository.findAllById(collaboratorIds).stream()
                .collect(Collectors.toMap(Collaborator::getId, Function.identity()));

        return leaves.stream()
                .map(leave -> {
                    Collaborator collaborator = collaborators.get(leave.getCollaboratorId());
                    return LeaveReportRow.builder()
                            .employeeName(collaborator == null ? "-" : collaborator.getFullName())
                            .leaveType(ReportLabels.leaveType(leave.getLeaveType()))
                            .startDate(leave.getStartDate())
                            .endDate(leave.getEndDate())
                            .durationDays(leave.getDurationDays())
                            .status(ReportLabels.absenceStatus(leave.getAbsenceStatus(), leave.getApproved()))
                            .build();
                })
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<LeaveReportRow> rows) {
        return ReportDocument.titled(title())
                .subtitle(ReportFormat.period(filter.getStartDate(), filter.getEndDate()) + " · " + DESCRIPTION)
                .kpis(Kpi.of("Registros", String.valueOf(rows.size())))
                .table(
                        List.of(
                                Column.left("Colaborador", 2.2f),
                                Column.left("Tipo", 1.6f),
                                Column.center("Início", 0.8f),
                                Column.center("Fim", 0.8f),
                                Column.right("Dias", 0.5f),
                                Column.left("Situação", 1.2f)),
                        rows.stream()
                                .map(row -> Row.of(
                                        Cell.of(row.getEmployeeName()),
                                        Cell.of(row.getLeaveType()),
                                        Cell.of(ReportFormat.date(row.getStartDate())),
                                        Cell.of(ReportFormat.date(row.getEndDate())),
                                        Cell.of(row.getDurationDays() == null ? "-" : String.valueOf(row.getDurationDays())),
                                        Cell.strong(row.getStatus(), statusTone(row.getStatus()))))
                                .toList(),
                        "Nenhum afastamento no período.");
    }

    private static ReportTone statusTone(String status) {
        return switch (status) {
            case "Cancelada", "Cancelado" -> ReportTone.ERROR;
            case "Pendente", "Rascunho", "Em andamento", "Encaminhado ao INSS" -> ReportTone.WARNING;
            case "Concluída", "Finalizado", "Aprovado", "Aprovado pelo INSS", "Validado" -> ReportTone.SUCCESS;
            default -> ReportTone.DEFAULT;
        };
    }
}
