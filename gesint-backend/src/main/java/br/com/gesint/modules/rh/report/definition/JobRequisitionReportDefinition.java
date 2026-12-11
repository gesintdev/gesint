package br.com.gesint.modules.rh.report.definition;

import java.time.OffsetDateTime;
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
import br.com.gesint.modules.rh.person.jobrequisition.entity.JobRequisition;
import br.com.gesint.modules.rh.person.jobrequisition.entity.JobRequisitionReasonEnum;
import br.com.gesint.modules.rh.person.jobrequisition.entity.JobRequisitionStatusEnum;
import br.com.gesint.modules.rh.person.jobrequisition.repository.JobRequisitionRepository;

/** Requisicoes de vaga do periodo: motivo, salario proposto, etapa de aprovacao e vaga gerada. */
@Component
public class JobRequisitionReportDefinition extends BaseCatalogReport<JobRequisition> {

    private final JobRequisitionRepository requisitionRepository;

    public JobRequisitionReportDefinition(JobRequisitionRepository requisitionRepository) {
        super("rh", "job-requisitions", "jobrequisition:read");
        this.requisitionRepository = requisitionRepository;
    }

    @Override
    public String title() {
        return "Requisições de vaga";
    }

    @Override
    protected String slug() {
        return "requisicoes-de-vaga";
    }

    @Override
    protected String description() {
        return "Pedidos de contratação e aprovações";
    }

    @Override
    @Transactional(readOnly = true)
    public List<JobRequisition> load(ReportFilterDto filter) {
        return requisitionRepository.findAllByStatusNotOrderByCreatedAtDesc(StatusEnum.DELETED).stream()
                .filter(r -> filter.covers(requested(r).atZoneSameInstant(ReportFormat.ZONE).toLocalDate()))
                .sorted((a, b) -> requested(a).compareTo(requested(b)))
                .toList();
    }

    @Override
    public ReportDocument document(ReportFilterDto filter, List<JobRequisition> rows) {
        long pending = rows.stream().filter(r -> r.getRequisitionStatus() != null && r.getRequisitionStatus().isPending()).count();
        long approved = rows.stream().filter(r -> r.getRequisitionStatus() == JobRequisitionStatusEnum.APPROVED).count();
        long rejected = rows.stream().filter(r -> r.getRequisitionStatus() == JobRequisitionStatusEnum.REJECTED).count();
        long replacement = rows.stream().filter(r -> r.getReason() == JobRequisitionReasonEnum.REPLACEMENT).count();
        return start(filter)
                .landscape()
                .kpis(
                        Kpi.of("Requisições", String.valueOf(rows.size())),
                        new Kpi("Em aprovação", String.valueOf(pending), ReportTone.forCount(pending, ReportTone.WARNING)),
                        new Kpi("Aprovadas", String.valueOf(approved), ReportTone.SUCCESS),
                        new Kpi("Recusadas", String.valueOf(rejected), rejected > 0 ? ReportTone.ERROR : ReportTone.DEFAULT),
                        Kpi.of("Substituições", String.valueOf(replacement)))
                .table(
                        List.of(
                                Column.center("Solicitada", 0.75f),
                                Column.left("Cargo", 1.6f),
                                Column.left("Motivo", 1.5f),
                                Column.right("Salário proposto", 0.9f),
                                Column.center("Início desejado", 0.85f),
                                Column.left("Situação", 1.1f),
                                Column.left("Aprovações", 1.8f)),
                        rows.stream().map(r -> Row.of(
                                Cell.of(ReportFormat.date(requested(r))),
                                Cell.of(ReportFormat.orDash(r.getJobPositionTitle())),
                                Cell.of(ReportLabels.requisitionReason(r.getReason()))
                                        .withSuffix(r.getReplacedCollaboratorName()),
                                Cell.of(r.getProposedSalary() == null ? "-" : ReportFormat.money(r.getProposedSalary())),
                                Cell.of(ReportFormat.date(r.getDesiredStartDate())),
                                Cell.strong(ReportLabels.requisitionStatus(r.getRequisitionStatus()),
                                        ReportLabels.requisitionTone(r.getRequisitionStatus())),
                                Cell.muted(approvals(r)))).toList(),
                        "Nenhuma requisição de vaga no período.");
    }

    private static OffsetDateTime requested(JobRequisition requisition) {
        return requisition.getSubmittedAt() != null ? requisition.getSubmittedAt() : requisition.getCreatedAt();
    }

    private static String approvals(JobRequisition r) {
        StringBuilder text = new StringBuilder();
        append(text, "Gestor", r.getManagerApprovedByName(), r.getManagerApprovedAt());
        append(text, "RH", r.getHrApprovedByName(), r.getHrApprovedAt());
        append(text, "Diretoria", r.getDirectorApprovedByName(), r.getDirectorApprovedAt());
        if (r.getRejectedAt() != null) {
            append(text, "Recusada", r.getRejectedByName(), r.getRejectedAt());
        }
        return text.isEmpty() ? "-" : text.toString();
    }

    private static void append(StringBuilder text, String stage, String name, OffsetDateTime at) {
        if (at == null) {
            return;
        }
        if (!text.isEmpty()) {
            text.append(" · ");
        }
        text.append(stage).append(": ").append(ReportFormat.orDash(name)).append(" em ").append(ReportFormat.date(at));
    }
}
