package br.com.gesint.modules.ctb.payroll.payslip.pdf;

import java.util.UUID;

public interface IPayslipPdfService {

    byte[] generatePdf(UUID payslipId);

    /** Mesmo PDF, sem permissao do ERP: so para o Portal do Colaborador, depois de conferir o dono. */
    byte[] generatePdfInternal(UUID payslipId);

    String buildFilename(UUID payslipId, Integer payslipCode);
}
