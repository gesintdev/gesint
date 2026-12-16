package br.com.gesint.admin.modules.root.security;

import java.time.Clock;
import java.time.Duration;
import java.util.Locale;

import org.springframework.stereotype.Component;

import br.com.gesint.admin.core.security.SlidingWindowLimiter;
import br.com.gesint.admin.modules.root.exception.AuthException;

/**
 * Limite de tentativas de login recusadas, para impedir que se adivinhe a senha por repeticao.
 *
 * <p>Por conta: {@value #MAX_FAILURES_PER_ACCOUNT} falhas em 15 min travam aquela conta ate a janela passar,
 * venham de onde vierem. Por IP: {@value #MAX_FAILURES_PER_ADDRESS} falhas em 15 min travam o endereco, contra
 * quem testa muitas contas. So falha conta; login certo zera as falhas da conta. Em memoria, como os demais
 * limites: o backend roda em uma instancia.
 */
@Component
public class LoginThrottle {

    static final int MAX_FAILURES_PER_ACCOUNT = 10;
    static final int MAX_FAILURES_PER_ADDRESS = 50;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private final SlidingWindowLimiter byAccount;
    private final SlidingWindowLimiter byAddress;

    public LoginThrottle() {
        this(Clock.systemUTC());
    }

    LoginThrottle(Clock clock) {
        this.byAccount = new SlidingWindowLimiter(MAX_FAILURES_PER_ACCOUNT, WINDOW, clock);
        this.byAddress = new SlidingWindowLimiter(MAX_FAILURES_PER_ADDRESS, WINDOW, clock);
    }

    /** Antes de conferir a senha: conta ou IP no limite recebem 429, sem olhar a senha. */
    public void assertAllowed(String scope, String login) {
        if (byAccount.isBlocked(accountKey(scope, login))
                || byAddress.isBlocked(SlidingWindowLimiter.currentAddress())) {
            throw AuthException.tooManyRequests();
        }
    }

    public void recordFailure(String scope, String login) {
        byAccount.record(accountKey(scope, login));
        byAddress.record(SlidingWindowLimiter.currentAddress());
    }

    public void recordSuccess(String scope, String login) {
        byAccount.clear(accountKey(scope, login));
    }

    private static String accountKey(String scope, String login) {
        String normalized = login == null ? "" : login.trim().toLowerCase(Locale.ROOT);
        return (scope == null ? "" : scope) + "|" + normalized;
    }
}
