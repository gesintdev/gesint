package br.com.gesint.core.report;

import java.util.List;

import org.springframework.stereotype.Component;

import br.com.gesint.core.audit.trail.AuditActionEnum;
import br.com.gesint.core.audit.trail.AuditTrailEntry;
import br.com.gesint.core.audit.trail.AuditTrailRecorder;

/** Gera o PDF de um {@link ReportDefinition} e registra a exportacao na trilha de auditoria. */
@Component
public class ReportExporter {

    private final PdfReportRenderer renderer;
    private final AuditTrailRecorder auditTrail;

    public ReportExporter(PdfReportRenderer renderer, AuditTrailRecorder auditTrail) {
        this.renderer = renderer;
        this.auditTrail = auditTrail;
    }

    public <F, R> GeneratedReport export(ReportDefinition<F, R> definition, F filter) {
        List<R> rows = definition.load(filter);
        byte[] content = renderer.render(definition.document(filter, rows));
        GeneratedReport report = new GeneratedReport(content, definition.filename(filter), rows.size());
        auditTrail.recordIsolated(AuditTrailEntry.of(AuditActionEnum.EXPORT, GeneratedReport.class, null)
                .recordLabel(report.filename())
                .detail(definition.auditDetail(rows))
                .reason("Exportação de relatório em PDF"));
        return report;
    }
}
