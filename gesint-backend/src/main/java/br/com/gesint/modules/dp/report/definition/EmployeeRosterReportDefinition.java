package br.com.gesint.modules.dp.report.definition;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Objects;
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
import br.com.gesint.modules.dp.organization.department.entity.Department;
import br.com.gesint.modules.dp.organization.department.repository.DepartmentRepository;
import br.com.gesint.modules.dp.organization.jobposition.entity.JobPosition;
import br.com.gesint.modules.dp.organization.jobposition.repository.JobPositionRepository;
import br.com.gesint.modules.dp.offboarding.repository.OffboardingRepository;
import br.com.gesint.modules.dp.report.model.EmployeeRosterReportRow;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.rh.person.contract.entity.EmploymentContract;
import br.com.gesint.modules.rh.person.contract.repository.EmploymentContractRepository;
import br.com.gesint.modules.rh.person.leave.entity.LeaveTypeEnum;
import br.com.gesint.modules.rh.person.leave.repository.LeaveRequestRepository;
import br.com.gesint.modules.root.repository.AppUserRepository;

@Component
public class EmployeeRosterReportDefinition extends BaseCatalogReport<EmployeeRosterReportRow> {

    private static final Set<String> SYSTEMS = Set.of("dp");
    private static final String KEY = "employees";
    private static final String AUTHORITY = "collaborator:export";

    private final CollaboratorRepository collaboratorRepository;
    private final EmploymentContractRepository contractRepository;
    private final JobPositionRepository jobPositionRepository;
    private final DepartmentRepository departmentRepository;
    private final OffboardingRepository offboardingRepository;
    private final LeaveRequestRepository leaveRepository;
    private final AppUserRepository appUserRepository;

    public EmployeeRosterReportDefinition(
            CollaboratorRepository collaboratorRepository,
            EmploymentContractRepository contractRepository,
            JobPositionRepository jobPositionRepository,
            DepartmentRepository departmentRepository,
            OffboardingRepository offboardingRepository,
            LeaveRequestRepository leaveRepository,
            AppUserRepository appUserRepository) {
        super(SYSTEMS, KEY, AUTHORITY);
        this.collaboratorRepository = collaboratorRepository;
        this.contractRepository = contractRepository;
        this.jobPositionRepository = jobPositionRepository;
        this.departmentRepository = departmentRepository;
        this.offboardingRepository = offboardingRepository;
        this.leaveRepository = leaveRepository;
        this.appUserRepository = appUserRepository;
    }

    @Override
    public String title() {
        return "Relatório de Funcionários";
    }

    @Override
    protected String slug() {
        return "relatorio-funcionarios";
    }

    @Override
    protected String description() {
        return "Resumo cadastral da equipe";
    }

    @Override
    public boolean requiresPeriod() {
        return false;
    }

    @Override
    public String filename(ReportFilterDto filter) {
        return "relatorio-funcionarios.pdf";
    }

    @Override
    @Transactional(readOnly = true)
    public List<EmployeeRosterReportRow> load(ReportFilterDto filter) {
        Set<UUID> systemAdminIds =
                Set.copyOf(appUserRepository.findCollaboratorIdsLinkedToSystemAdmin(StatusEnum.DELETED));
        var collaborators = collaboratorRepository.findByStatusNotOrderByFullNameAsc(StatusEnum.DELETED).stream()
                .filter(collaborator -> !systemAdminIds.contains(collaborator.getId()))
                .toList();
        List<UUID> collaboratorIds =
                collaborators.stream().map(collaborator -> collaborator.getId()).toList();
        Set<UUID> offboardedIds = collaboratorIds.isEmpty()
                ? Set.of()
                : Set.copyOf(
                        offboardingRepository.findOffboardedCollaboratorIdsIn(collaboratorIds, StatusEnum.DELETED));
        LocalDate today = LocalDate.now(ZoneId.of("America/Sao_Paulo"));
        Set<UUID> leaveIds = collaboratorIds.isEmpty()
                ? Set.of()
                : leaveRepository
                        .findApprovedAbsencesByCollaboratorInOverlapping(
                                collaboratorIds,
                                LeaveTypeEnum.VACATION,
                                today,
                                today,
                                StatusEnum.DELETED)
                        .stream()
                        .map(leave -> leave.getCollaboratorId())
                        .collect(Collectors.toSet());
        Map<UUID, EmploymentContract> contracts = collaborators.stream()
                .map(collaborator -> contractRepository
                        .findFirstByCollaboratorIdAndStatusNotOrderByStartDateDesc(
                                collaborator.getId(), StatusEnum.DELETED)
                        .orElse(null))
                .filter(Objects::nonNull)
                .collect(Collectors.toMap(EmploymentContract::getCollaboratorId, Function.identity()));

        Set<UUID> jobPositionIds = contracts.values().stream()
                .map(EmploymentContract::getJobPositionId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, JobPosition> jobPositions = jobPositionRepository.findAllById(jobPositionIds).stream()
                .collect(Collectors.toMap(JobPosition::getId, Function.identity()));
        Set<UUID> departmentIds = jobPositions.values().stream()
                .map(JobPosition::getDepartmentId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, Department> departments = departmentRepository.findAllById(departmentIds).stream()
                .collect(Collectors.toMap(Department::getId, Function.identity()));

        return collaborators.stream()
                .map(collaborator -> {
                    EmploymentContract contract = contracts.get(collaborator.getId());
                    JobPosition job = contract == null ? null : jobPositions.get(contract.getJobPositionId());
                    Department department = job == null ? null : departments.get(job.getDepartmentId());
                    return EmployeeRosterReportRow.builder()
                            .code(collaborator.getCode())
                            .employeeName(collaborator.getFullName())
                            .department(department == null ? "-" : department.getName())
                            .jobPosition(job == null ? "-" : job.getTitle())
                            .admissionDate(contract == null ? null : contract.getStartDate())
                            .status(statusLabel(collaborator.getId(), collaborator.getStatus(), offboardedIds, leaveIds))
                            .build();
                })
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<EmployeeRosterReportRow> rows) {
        return ReportDocument.titled(title())
                .subtitle(description())
                .kpis(
                        Kpi.of("Funcionários", String.valueOf(rows.size())),
                        new Kpi("Ativos", String.valueOf(count(rows, "Ativo")), ReportTone.SUCCESS),
                        new Kpi("Afastados", String.valueOf(count(rows, "Afastado")), ReportTone.WARNING),
                        new Kpi("Desligados", String.valueOf(count(rows, "Desligado")), ReportTone.MUTED))
                .table(
                        List.of(
                                Column.left("Código", 0.6f),
                                Column.left("Funcionário", 2.2f),
                                Column.left("Departamento", 1.4f),
                                Column.left("Cargo", 1.6f),
                                Column.center("Admissão", 0.9f),
                                Column.left("Situação", 0.9f)),
                        rows.stream()
                                .map(row -> Row.of(
                                        Cell.muted(row.getCode() == null ? "-" : String.valueOf(row.getCode())),
                                        Cell.of(row.getEmployeeName()),
                                        Cell.of(row.getDepartment()),
                                        Cell.of(row.getJobPosition()),
                                        Cell.of(ReportFormat.date(row.getAdmissionDate())),
                                        Cell.strong(row.getStatus(), statusTone(row.getStatus()))))
                                .toList(),
                        "Nenhum funcionário cadastrado.");
    }

    private static long count(List<EmployeeRosterReportRow> rows, String status) {
        return rows.stream().filter(row -> status.equals(row.getStatus())).count();
    }

    private static ReportTone statusTone(String status) {
        return switch (status) {
            case "Ativo" -> ReportTone.SUCCESS;
            case "Afastado" -> ReportTone.WARNING;
            case "Desligado" -> ReportTone.ERROR;
            default -> ReportTone.MUTED;
        };
    }

    private static String statusLabel(
            UUID collaboratorId, StatusEnum status, Set<UUID> offboardedIds, Set<UUID> leaveIds) {
        if (offboardedIds.contains(collaboratorId)) return "Desligado";
        if (leaveIds.contains(collaboratorId)) return "Afastado";
        return status == StatusEnum.ACTIVE ? "Ativo" : "Inativo";
    }
}
