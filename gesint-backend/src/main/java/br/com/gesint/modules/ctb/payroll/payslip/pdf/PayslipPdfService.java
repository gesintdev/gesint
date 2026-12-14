package br.com.gesint.modules.ctb.payroll.payslip.pdf;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

import br.com.gesint.core.audit.trail.AuditActionEnum;
import br.com.gesint.core.audit.trail.AuditTrailEntry;
import br.com.gesint.core.audit.trail.AuditTrailRecorder;
import br.com.gesint.core.report.PdfReportRenderer;
import br.com.gesint.core.report.ReportBlock.CardLine;
import br.com.gesint.core.report.ReportBlock.Card;
import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Field;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.ReportBlock.Signature;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.ctb.payroll.event.entity.PayrollEventTypeEnum;
import br.com.gesint.modules.ctb.payroll.payslip.entity.Payslip;

/** Holerite (recibo de pagamento CLT) na casca padrao dos relatorios do Gesint. */
@Service
public class PayslipPdfService implements IPayslipPdfService {

    private final PayslipPdfDataLoader dataLoader;
    private final PdfReportRenderer renderer;
    private final AuditTrailRecorder auditTrail;

    public PayslipPdfService(PayslipPdfDataLoader dataLoader, PdfReportRenderer renderer, AuditTrailRecorder auditTrail) {
        this.dataLoader = dataLoader;
        this.renderer = renderer;
        this.auditTrail = auditTrail;
    }

    @Override
    @PreAuthorize("hasAuthority('payslip:read')")
    public byte[] generatePdf(UUID payslipId) {
        return generatePdfInternal(payslipId);
    }

    /** Sem checagem de permissao: o Portal do Colaborador ja conferiu que o holerite e do colaborador do token. */
    @Override
    public byte[] generatePdfInternal(UUID payslipId) {
        byte[] pdf = renderer.render(document(dataLoader.load(payslipId)));
        auditTrail.recordIsolated(AuditTrailEntry.of(AuditActionEnum.PAYSLIP_VIEW, Payslip.class, payslipId));
        return pdf;
    }

    @Override
    public String buildFilename(UUID payslipId, Integer payslipCode) {
        String code = payslipCode != null ? String.valueOf(payslipCode) : payslipId.toString();
        return "holerite-" + code + ".pdf";
    }

    static ReportDocument document(PayslipPdfDocument data) {
        List<Row> rows = new ArrayList<>();
        for (PayslipPdfLineItem line : data.lines()) {
            boolean informative = line.eventType() == PayrollEventTypeEnum.INFORMATIVE;
            rows.add(Row.of(
                    Cell.muted(ReportFormat.orDash(line.eventCode())),
                    Cell.of(ReportFormat.orDash(line.description())),
                    Cell.of(ReportFormat.number(line.quantity())),
                    Cell.of(ReportFormat.money(line.earnings())),
                    informative ? Cell.muted("(inf.)") : Cell.of(ReportFormat.money(line.deductions()))));
        }
        return ReportDocument.titled("Demonstrativo de pagamento")
                .subtitle("Competência " + ReportFormat.orDash(data.competenceLabel()) + " · Recibo de pagamento de salário (CLT)")
                .badge("Holerite nº " + (data.payslipCode() != null ? data.payslipCode() : "-"), ReportTone.PRIMARY)
                .company(data.companyName(), data.companyCnpj())
                .fields(
                        new float[] {2.4f, 1.2f, 1.2f, 1.2f},
                        Field.of("Colaborador", data.collaboratorName()),
                        Field.of("CPF", ReportFormat.cpf(data.collaboratorCpf())),
                        Field.of("Competência", data.competenceLabel()),
                        Field.of("Folha gerada em", data.generatedAt() != null ? ReportFormat.dateTime(data.generatedAt()) : null))
                .kpis(
                        Kpi.of("Salário base", ReportFormat.money(data.baseSalary())),
                        new Kpi("Proventos", ReportFormat.money(data.grossAmount()), ReportTone.SUCCESS),
                        new Kpi("Descontos", ReportFormat.money(data.deductionsAmount()), ReportTone.ERROR),
                        new Kpi("Líquido a receber", ReportFormat.money(data.netAmount()), ReportTone.PRIMARY))
                .table(
                        List.of(
                                Column.left("Código", 0.8f),
                                Column.left("Descrição", 3f),
                                Column.right("Referência", 1f),
                                Column.right("Proventos", 1.3f),
                                Column.right("Descontos", 1.3f)),
                        rows,
                        "Sem lançamentos calculados.")
                .cards(new Card("Totais", List.of(
                        CardLine.of("Total de proventos", ReportFormat.money(data.grossAmount())),
                        CardLine.of("Total de descontos", ReportFormat.money(data.deductionsAmount())),
                        new CardLine("Líquido a receber", ReportFormat.money(data.netAmount()), ReportTone.PRIMARY))))
                .note("Documento gerado eletronicamente pelo Gesint. Validade sujeita à conferência da folha processada.")
                .signatures(new Signature("Colaborador", "Declaro ter recebido a importância líquida discriminada neste recibo."));
    }
}
