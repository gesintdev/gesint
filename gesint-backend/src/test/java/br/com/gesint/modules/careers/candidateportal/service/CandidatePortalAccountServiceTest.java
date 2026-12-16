package br.com.gesint.modules.careers.candidateportal.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.core.tenant.ClientPublicUrl;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.core.tenant.TenantProvisioningStatus;
import br.com.gesint.modules.careers.candidateportal.dto.CandidatePortalTokenResponseDto;
import br.com.gesint.modules.careers.candidateportal.exception.CandidatePortalException;
import br.com.gesint.modules.talent.account.dto.TalentIdentity;
import br.com.gesint.modules.talent.account.exception.TalentAccountException;
import br.com.gesint.modules.talent.account.service.TalentAccountService;
import br.com.gesint.modules.talent.account.service.TalentEmailAccountService;

class CandidatePortalAccountServiceTest {

    private final TalentEmailAccountService emailAccountService = mock(TalentEmailAccountService.class);
    private final TalentAccountService accountService = mock(TalentAccountService.class);
    private final CandidatePortalAuthService authService = mock(CandidatePortalAuthService.class);
    private final ClientPublicUrl clientPublicUrl = mock(ClientPublicUrl.class);
    private final CandidatePortalAccountService service =
            new CandidatePortalAccountService(emailAccountService, accountService, authService, clientPublicUrl);
    private final CandidatePortalTokenResponseDto tokens = CandidatePortalTokenResponseDto.builder().build();

    @BeforeEach
    void tenant() {
        TenantContextHolder.set(new TenantContext(
                UUID.randomUUID(), "empresa-a", "tenant_empresa_a", "Empresa A", TenantProvisioningStatus.READY, "ACTIVE"));
    }

    @AfterEach
    void clear() {
        TenantContextHolder.clear();
    }

    @Test
    void contaGesintAbreAContaDaEmpresaELigaAsDuas() {
        TalentIdentity identity = new TalentIdentity(UUID.randomUUID(), "maria@exemplo.com", "Maria Silva", "ACTIVE");
        when(emailAccountService.authenticate("maria@exemplo.com", "senha1234")).thenReturn(identity);
        when(authService.signInWithAccount(identity)).thenReturn(tokens);

        assertThat(service.login("maria@exemplo.com", "senha1234")).isSameAs(tokens);
        verify(accountService).linkCompany(any(), any());
        verify(authService, never()).login(any());
    }

    @Test
    void senhaDoPortalAntigoContinuaEntrando() {
        when(emailAccountService.authenticate(any(), any())).thenThrow(TalentAccountException.passwordLoginInvalid());
        when(authService.login(any())).thenReturn(tokens);

        assertThat(service.login("antigo@exemplo.com", "senha1234")).isSameAs(tokens);
    }

    @Test
    void semContaNenhumaAMensagemEAMesmaDaContaGesint() {
        BusinessException invalid = TalentAccountException.passwordLoginInvalid();
        when(emailAccountService.authenticate(any(), any())).thenThrow(invalid);
        when(authService.login(any())).thenThrow(CandidatePortalException.invalidCredentials());

        assertThatThrownBy(() -> service.login("ninguem@exemplo.com", "senha1234")).isSameAs(invalid);
    }

    @Test
    void limiteDeTentativasNaoCaiNoLoginAntigo() {
        BusinessException tooMany = TalentAccountException.tooManyLogins();
        when(emailAccountService.authenticate(any(), any())).thenThrow(tooMany);

        assertThatThrownBy(() -> service.login("maria@exemplo.com", "senha1234")).isSameAs(tooMany);
        verify(authService, never()).login(any());
    }

    @Test
    void semEmpresaNaoHaLogin() {
        TenantContextHolder.clear();

        assertThatThrownBy(() -> service.login("maria@exemplo.com", "senha1234"))
                .isInstanceOf(CandidatePortalException.class);
    }
}
