package br.com.gesint.core.report;

import java.time.OffsetDateTime;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.audit.CurrentAuditor;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.modules.ctb.payroll.integration.CompanyDisplayProvider;
import br.com.gesint.modules.ctb.payroll.integration.CompanyDisplaySnapshot;
import br.com.gesint.modules.root.repository.AppUserRepository;

/** Monta o {@link ReportHeader} da requisicao atual (empresa principal e usuario logado). */
@Component
public class ReportHeaderProvider {

    private final CompanyDisplayProvider companyDisplayProvider;
    private final AppUserRepository appUserRepository;

    public ReportHeaderProvider(CompanyDisplayProvider companyDisplayProvider, AppUserRepository appUserRepository) {
        this.companyDisplayProvider = companyDisplayProvider;
        this.appUserRepository = appUserRepository;
    }

    @Transactional(readOnly = true)
    public ReportHeader current() {
        CompanyDisplaySnapshot company = companyDisplayProvider.findPrimary().orElse(null);
        String userName = CurrentAuditor.userId()
                .flatMap(id -> appUserRepository.findByIdAndStatusNot(id, StatusEnum.DELETED))
                .map(user -> user.getName() != null && !user.getName().isBlank() ? user.getName() : user.getUsername())
                .orElse(null);
        return new ReportHeader(
                company == null ? null : blankToNull(company.legalName() != null && !company.legalName().isBlank()
                        ? company.legalName()
                        : company.tradeName()),
                company == null ? null : blankToNull(company.cnpj()),
                userName,
                OffsetDateTime.now(ReportFormat.ZONE));
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
