package br.com.gesint.modules.ctb.payroll.payslip.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.com.gesint.core.base.repository.IBaseRepository;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.ctb.payroll.entity.PayrollStatusEnum;
import br.com.gesint.modules.ctb.payroll.payslip.entity.Payslip;

@Repository
public interface PayslipRepository extends IBaseRepository<Payslip> {

    List<Payslip> findAllByPayrollRunIdAndStatusNot(UUID payrollRunId, StatusEnum status);

    Optional<Payslip> findByPayrollRunIdAndCollaboratorIdAndStatusNot(
            UUID payrollRunId, UUID collaboratorId, StatusEnum status);

    /** Holerites do colaborador em folhas com a situacao pedida (o Portal do Colaborador so mostra folha fechada). */
    @Query("""
            SELECT p FROM Payslip p, PayrollRun r
            WHERE p.payrollRunId = r.id
              AND p.collaboratorId = :collaboratorId
              AND r.payrollStatus = :payrollStatus
              AND p.status <> :deleted
              AND r.status <> :deleted
            ORDER BY r.referenceDate DESC
            """)
    List<Payslip> findByCollaboratorInRunStatus(
            @Param("collaboratorId") UUID collaboratorId,
            @Param("payrollStatus") PayrollStatusEnum payrollStatus,
            @Param("deleted") StatusEnum deleted);
}
