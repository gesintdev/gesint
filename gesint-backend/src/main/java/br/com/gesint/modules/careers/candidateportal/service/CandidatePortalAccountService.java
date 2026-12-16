package br.com.gesint.modules.careers.candidateportal.service;

import org.springframework.stereotype.Service;

import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.core.tenant.ClientPublicUrl;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalLoginRequestDto;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalTokenResponseDto;
import br.com.gesint.modules.careers.candidateportal.exception.CandidatePortalException;
import br.com.gesint.modules.talent.account.dto.TalentIdentity;
import br.com.gesint.modules.talent.account.exception.TalentAccountExceptions;
import br.com.gesint.modules.talent.account.service.TalentAccountService;
import br.com.gesint.modules.talent.account.service.TalentEmailAccountService;

/**
 * Conta do candidato na pagina de carreiras da empresa, sem passar pelo site: entrar com e-mail e senha, criar a
 * conta com codigo no e-mail e criar nova senha. A conta e a mesma conta Gesint do Portal de Vagas (schema
 * talent); a sessao devolvida e a do portal desta empresa.
 *
 * <p>Sem transacao aqui de proposito: a contagem de tentativas do codigo precisa ficar gravada mesmo quando o
 * codigo esta errado. Só a abertura da conta da empresa ({@link CandidatePortalAuthService#signInWithAccount})
 * roda em transacao.
 */
@Service
public class CandidatePortalAccountService {

    private final TalentEmailAccountService emailAccountService;
    private final TalentAccountService accountService;
    private final CandidatePortalAuthService authService;
    private final ClientPublicUrl clientPublicUrl;

    public CandidatePortalAccountService(
            TalentEmailAccountService emailAccountService,
            TalentAccountService accountService,
            CandidatePortalAuthService authService,
            ClientPublicUrl clientPublicUrl) {
        this.emailAccountService = emailAccountService;
        this.accountService = accountService;
        this.authService = authService;
        this.clientPublicUrl = clientPublicUrl;
    }

    /**
     * Conta Gesint primeiro; quem so tinha senha no portal antigo desta empresa continua entrando. As duas falhas
     * dao a mesma mensagem (nao revela se o e-mail tem conta).
     */
    public CandidatePortalTokenResponseDto login(String email, String password) {
        TenantContext tenant = requireTenant();
        BusinessException accountFailure;
        try {
            return finish(emailAccountService.authenticate(email, password), tenant);
        } catch (BusinessException ex) {
            accountFailure = ex;
        }
        if (!isWrongPassword(accountFailure)) {
            throw accountFailure;
        }
        try {
            CandidatePortalLoginRequestDto legacy = new CandidatePortalLoginRequestDto();
            legacy.setEmail(email);
            legacy.setPassword(password);
            return authService.login(legacy);
        } catch (CandidatePortalException ex) {
            throw accountFailure;
        }
    }

    public void startSignup(String fullName, String email, String password) {
        emailAccountService.startSignup(fullName, email, password, brand(requireTenant()));
    }

    public void resendSignup(String email) {
        emailAccountService.resendSignup(email, brand(requireTenant()));
    }

    public CandidatePortalTokenResponseDto confirmSignup(String email, String code) {
        TenantContext tenant = requireTenant();
        return finish(emailAccountService.confirmSignupIdentity(email, code), tenant);
    }

    public void forgotPassword(String email) {
        emailAccountService.forgotPassword(email, brand(requireTenant()));
    }

    public CandidatePortalTokenResponseDto resetPassword(String email, String code, String newPassword) {
        TenantContext tenant = requireTenant();
        return finish(emailAccountService.resetPasswordIdentity(email, code, newPassword), tenant);
    }

    /** Abre a conta desta empresa e liga a conta Gesint a ela (as candidaturas aparecem no Portal de Vagas). */
    private CandidatePortalTokenResponseDto finish(TalentIdentity identity, TenantContext tenant) {
        CandidatePortalTokenResponseDto tokens = authService.signInWithAccount(identity);
        accountService.linkCompany(identity, tenant);
        return tokens;
    }

    private TalentEmailAccountService.Brand brand(TenantContext tenant) {
        String company = tenant.name() == null || tenant.name().isBlank() ? tenant.slug() : tenant.name();
        return new TalentEmailAccountService.Brand(company, clientPublicUrl.appBase(tenant.slug()) + "/careers/portal/login");
    }

    private static boolean isWrongPassword(BusinessException ex) {
        return TalentAccountExceptions.PASSWORD_LOGIN_INVALID_CODE.equals(ex.getCode());
    }

    private static TenantContext requireTenant() {
        return TenantContextHolder.getOptional().orElseThrow(CandidatePortalException::unauthorized);
    }
}
