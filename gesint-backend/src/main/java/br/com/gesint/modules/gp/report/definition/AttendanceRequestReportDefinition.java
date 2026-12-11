package br.com.gesint.modules.gp.report.definition;

import java.util.HashSet;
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
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.attendance.entity.AttendanceRequest;
import br.com.gesint.modules.gp.attendance.entity.AttendanceRequestTypeEnum;
import br.com.gesint.modules.gp.attendance.repository.AttendanceRequestRepository;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.core.report.ReportFilterDto;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.repository.AppUserRepository;

/** Solicitacoes de ajuste do periodo: o que foi pedido, a decisao, quem analisou e o motivo. */
@Component
public class AttendanceRequestReportDefinition extends GpReportDefinition<AttendanceRequest> {

    private final AttendanceRequestRepository requestRepository;
    private final CollaboratorRepository collaboratorRepository;
    private final AppUserRepository appUserRepository;

    public AttendanceRequestReportDefinition(
            AttendanceEvaluationService evaluationService,
            AttendanceRequestRepository requestRepository,
            CollaboratorRepository collaboratorRepository,
            AppUserRepository appUserRepository) {
        super(evaluationService, "attendance-requests", "attendancerequest:read");
        this.requestRepository = requestRepository;
        this.collaboratorRepository = collaboratorRepository;
        this.appUserRepository = appUserRepository;
    }

    @Override
    public String title() {
        return "Solicitações de ajuste";
    }

    @Override
    protected String slug() {
        return "solicitacoes-de-ajuste";
    }

    @Override
    protected String description() {
        return "Pedidos de ajuste, abono e atestado";
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttendanceRequest> load(ReportFilterDto filter) {
        return requestRepository.findForReport(
                filter.getStartDate(), filter.getEndDate(), filter.getCollaboratorId(), StatusEnum.DELETED);
    }

    @Override
    @Transactional(readOnly = true)
    public ReportDocument document(ReportFilterDto filter, List<AttendanceRequest> rows) {
        Set<UUID> collaboratorIds = rows.stream().map(AttendanceRequest::getCollaboratorId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        Map<UUID, Collaborator> collaborators = collaboratorRepository.findAllById(collaboratorIds).stream()
                .collect(Collectors.toMap(Collaborator::getId, Function.identity()));
        Set<UUID> reviewerIds = new HashSet<>(rows.stream().map(AttendanceRequest::getReviewedBy)
                .filter(Objects::nonNull).toList());
        Map<UUID, String> reviewers = appUserRepository.findAllById(reviewerIds).stream()
                .collect(Collectors.toMap(AppUser::getId, user -> user.getName() != null && !user.getName().isBlank()
                        ? user.getName() : user.getUsername()));

        long pending = rows.stream().filter(r -> "PENDING".equals(r.getRequestStatus())).count();
        long approved = rows.stream().filter(r -> "APPROVED".equals(r.getRequestStatus())).count();
        long rejected = rows.stream().filter(r -> "REJECTED".equals(r.getRequestStatus())).count();
        return start(filter)
                .landscape()
                .kpis(
                        Kpi.of("Solicitações", String.valueOf(rows.size())),
                        new Kpi("Aguardando análise", String.valueOf(pending), ReportTone.forCount(pending, ReportTone.WARNING)),
                        new Kpi("Aprovadas", String.valueOf(approved), ReportTone.SUCCESS),
                        new Kpi("Recusadas", String.valueOf(rejected), rejected > 0 ? ReportTone.ERROR : ReportTone.DEFAULT))
                .table(
                        List.of(
                                Column.left("Data do ponto", 0.75f),
                                Column.left("Colaborador", 1.9f),
                                Column.left("Tipo", 1.1f),
                                Column.left("Como estava", 1.2f),
                                Column.left("Solicitado", 1.2f),
                                Column.left("Situação", 0.8f),
                                Column.left("Analisado por", 1.4f),
                                Column.left("Motivo / observação", 1.9f)),
                        rows.stream()
                                .map(request -> {
                                    Collaborator collaborator = collaborators.get(request.getCollaboratorId());
                                    String reviewer = request.getReviewedBy() == null ? null : reviewers.get(request.getReviewedBy());
                                    return Row.of(
                                            Cell.of(ReportFormat.date(request.getWorkDate())),
                                            collaborator(collaborator == null ? null : AttendanceEvaluationService.displayName(collaborator),
                                                    collaborator == null ? null : collaborator.getCode()),
                                            Cell.of(typeLabel(request.getRequestType())),
                                            Cell.muted(times(request.getOriginalClockIn(), request.getOriginalBreakStart(),
                                                    request.getOriginalBreakEnd(), request.getOriginalClockOut())),
                                            Cell.of(times(request.getClockIn(), request.getBreakStart(),
                                                    request.getBreakEnd(), request.getClockOut())),
                                            statusCell(request.getRequestStatus()),
                                            Cell.of(ReportFormat.orDash(reviewer))
                                                    .withSuffix(request.getReviewedAt() == null ? null : ReportFormat.dateTime(request.getReviewedAt())),
                                            Cell.muted(ReportFormat.orDash(request.getReviewReason() != null
                                                    ? request.getReviewReason() : request.getNotes())));
                                })
                                .toList(),
                        "Nenhuma solicitação de ajuste no período.");
    }

    private static String times(java.time.LocalTime in, java.time.LocalTime breakStart,
            java.time.LocalTime breakEnd, java.time.LocalTime out) {
        if (in == null && breakStart == null && breakEnd == null && out == null) {
            return "-";
        }
        String text = AttendanceTimeFormat.clock(in) + " – " + AttendanceTimeFormat.clock(out);
        return breakStart != null || breakEnd != null
                ? text + " (int. " + AttendanceTimeFormat.clock(breakStart) + "–" + AttendanceTimeFormat.clock(breakEnd) + ")"
                : text;
    }

    private static Cell statusCell(String status) {
        return switch (status == null ? "" : status) {
            case "APPROVED" -> Cell.strong("Aprovada", ReportTone.SUCCESS);
            case "REJECTED" -> Cell.strong("Recusada", ReportTone.ERROR);
            case "PENDING" -> Cell.strong("Pendente", ReportTone.WARNING);
            default -> Cell.muted(ReportFormat.orDash(status));
        };
    }

    private static String typeLabel(AttendanceRequestTypeEnum type) {
        if (type == null) {
            return "Ajuste de ponto";
        }
        return switch (type) {
            case TIME_ADJUSTMENT -> "Ajuste de ponto";
            case DAY_ABSENCE_EXCUSE -> "Abono de dia";
            case MEDICAL_CERTIFICATE -> "Atestado médico";
            case LEAVE_ABSENCE -> "Afastamento";
            case HOUR_BANK -> "Banco de horas";
            case OUTSIDE_SCHEDULE -> "Fora da escala";
            case OTHER -> "Outro";
        };
    }
}
