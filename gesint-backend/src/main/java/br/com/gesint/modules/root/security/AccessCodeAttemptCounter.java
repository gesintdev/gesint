package br.com.gesint.modules.root.security;

import java.util.UUID;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.modules.root.repository.AppUserRepository;

/**
 * Conta as conferencias do codigo de acesso numa transacao propria: o erro de codigo errado desfaz a
 * transacao de quem chamou, mas a tentativa precisa ficar gravada, senao o limite nunca e atingido.
 */
@Component
public class AccessCodeAttemptCounter {

    private final AppUserRepository appUserRepository;

    public AccessCodeAttemptCounter(AppUserRepository appUserRepository) {
        this.appUserRepository = appUserRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public int register(UUID userId) {
        Integer attempts = appUserRepository.registerAccessCodeAttempt(userId);
        return attempts == null ? Integer.MAX_VALUE : attempts;
    }
}
