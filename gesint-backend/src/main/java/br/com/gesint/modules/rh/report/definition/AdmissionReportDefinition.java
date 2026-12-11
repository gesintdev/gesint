package br.com.gesint.modules.rh.report.definition;

import java.util.List;
import java.util.Locale;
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
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionProcess;
import br.com.gesint.modules.rh.person.collaborators.admission.entity.AdmissionStatusEnum;
import br.com.gesint.modules.rh.person.collaborators.admission.repository.AdmissionProcessRepository;
import br.com.gesint.modules.rh.report.model.AdmissionReportRow;

@Component
public class AdmissionReportDefinition extends BaseCatalogReport<AdmissionReportRow> {

    private static final Set<String> SYSTEMS = Set.of("rh");
    private static final String KEY = "admissions";
    private static final String AUTHORITY = "admission:export";
    private static final String DESCRIPTION = "Admissões e movimentações admissionais";

    private final AdmissionProcessRepository admissionRepository;
    private final JobPositionRepository jobPositionRepository;
    private final DepartmentRepository departmentRepository;

    public AdmissionReportDefinition(
            AdmissionProcessRepository admissionRepository,
            JobPositionRepository jobPositionRepository,
            DepartmentRepository departmentRepository) {
        super(SYSTEMS, KEY, AUTHORITY);
        this.admissionRepository = admissionRepository;
        this.jobPositionRepository = jobPositionRepository;
        this.departmentRepository = departmentRepository;
    }

    @Override
    public String title() {
        return "Admissões por Período";
    }

    @Override
    protected String slug() {
        return "admissoes";
    }

    @Override
    protected String description() {
        return DESCRIPTION;
    }

    @Override
    @Transactional(readOnly = true)
    public List<AdmissionReportRow> load(ReportFilterDto filter) {
        List<AdmissionProcess> admissions = admissionRepository.findForReport(
                filter.getStartDate(), filter.getEndDate(), AdmissionStatusEnum.CANCELLED, StatusEnum.DELETED);
        Set<UUID> jobIds = admissions.stream()
                .map(AdmissionProcess::getJobPositionId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, JobPosition> jobs = jobPositionRepository.findAllById(jobIds).stream()
                .collect(Collectors.toMap(JobPosition::getId, Function.identity()));
        Set<UUID> departmentIds = admissions.stream()
                .map(AdmissionProcess::getDepartmentId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        departmentIds.addAll(jobs.values().stream()
                .map(JobPosition::getDepartmentId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet()));
        Map<UUID, Department> departments = departmentRepository.findAllById(departmentIds).stream()
                .collect(Collectors.toMap(Department::getId, Function.identity()));

        return admissions.stream()
                .map(admission -> {
                    JobPosition job = jobs.get(admission.getJobPositionId());
                    UUID departmentId = admission.getDepartmentId() != null
                            ? admission.getDepartmentId()
                            : job == null ? null : job.getDepartmentId();
                    Department department = departments.get(departmentId);
                    return AdmissionReportRow.builder()
                            .employeeName(admission.getFullName())
                            .admissionDate(firstDate(admission))
                            .department(department == null ? "-" : department.getName())
                            .jobPosition(job == null ? "-" : job.getTitle())
                            .contractType(pretty(admission.getContractType().name()))
                            .status(statusLabel(admission.getAdmissionStatus()))
                            .build();
                })
                .toList();
    }

    private static java.time.LocalDate firstDate(AdmissionProcess admission) {
        if (admission.getContractStartDate() != null) return admission.getContractStartDate();
        if (admission.getExpectedStartDate() != null) return admission.getExpectedStartDate();
        if (admission.getCompletedAt() != null) return admission.getCompletedAt();
        return admission.getStartedAt();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<AdmissionReportRow> rows) {
        return ReportDocument.titled(title())
                .subtitle(ReportFormat.period(filter.getStartDate(), filter.getEndDate()) + " · " + DESCRIPTION)
                .kpis(Kpi.of("Registros", String.valueOf(rows.size())))
                .table(
                        List.of(
                                Column.left("Colaborador", 2.2f),
                                Column.center("Admissão", 0.9f),
                                Column.left("Departamento", 1.4f),
                                Column.left("Cargo", 1.5f),
                                Column.left("Contrato", 1f),
                                Column.left("Situação", 1f)),
                        rows.stream()
                                .map(row -> Row.of(
                                        Cell.of(row.getEmployeeName()),
                                        Cell.of(ReportFormat.date(row.getAdmissionDate())),
                                        Cell.of(row.getDepartment()),
                                        Cell.of(row.getJobPosition()),
                                        Cell.muted(row.getContractType()),
                                        Cell.strong(row.getStatus(), statusTone(row.getStatus()))))
                                .toList(),
                        "Nenhuma admissão no período.");
    }

    private static ReportTone statusTone(String status) {
        return switch (status) {
            case "Cancelada", "Cancelado" -> ReportTone.ERROR;
            case "Pendente", "Rascunho", "Em andamento", "Encaminhado ao INSS" -> ReportTone.WARNING;
            case "Concluída", "Finalizado", "Aprovado", "Aprovado pelo INSS", "Validado" -> ReportTone.SUCCESS;
            default -> ReportTone.DEFAULT;
        };
    }

    private static String statusLabel(AdmissionStatusEnum status) {
        return switch (status) {
            case DRAFT -> "Rascunho";
            case IN_PROGRESS -> "Em andamento";
            case COMPLETED -> "Concluída";
            case CANCELLED -> "Cancelada";
        };
    }

    private static String pretty(String value) {
        String normalized = value.replace('_', ' ').toLowerCase(Locale.forLanguageTag("pt-BR"));
        return Character.toUpperCase(normalized.charAt(0)) + normalized.substring(1);
    }
}
