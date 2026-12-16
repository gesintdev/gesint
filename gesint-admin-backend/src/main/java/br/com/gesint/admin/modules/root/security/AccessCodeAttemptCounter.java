package br.com.gesint.admin.modules.root.security;

import java.util.UUID;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.admin.modules.adminuser.repository.AdminUserRepository;

/**
 * Conta as conferencias do codigo de acesso numa transacao propria: o erro de codigo errado desfaz a
 * transacao de quem chamou, mas a tentativa precisa ficar gravada, senao o limite nunca e atingido.
 */
@Component
public class AccessCodeAttemptCounter {

    private final AdminUserRepository adminUserRepository;

    public AccessCodeAttemptCounter(AdminUserRepository adminUserRepository) {
        this.adminUserRepository = adminUserRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public int register(UUID adminUserId) {
        Integer attempts = adminUserRepository.registerAccessCodeAttempt(adminUserId);
        return attempts == null ? Integer.MAX_VALUE : attempts;
    }
}
