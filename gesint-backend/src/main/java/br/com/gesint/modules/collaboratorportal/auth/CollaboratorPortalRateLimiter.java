package br.com.gesint.modules.collaboratorportal.auth;

import java.net.InetAddress;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import br.com.gesint.core.audit.trail.ClientAddressResolver;
import br.com.gesint.modules.collaboratorportal.exception.CollaboratorPortalException;

/**
 * Limite de tentativas erradas por IP no login e no primeiro acesso do Portal do Colaborador.
 *
 * So erros contam: um escritorio inteiro entrando pela mesma rede de manha nao pode ser barrado
 * por acertar o PIN. O bloqueio por conta ({@code collaborator_portal_account}) continua sendo a
 * protecao principal; este limite segura quem testa muitos CPFs a partir do mesmo endereco.
 * Fica em memoria porque o backend roda em uma instancia; o reforco opcional e uma regra de rate
 * limit na Cloudflare para {@code /api/v1/public/collaborator-portal/auth/*}.
 */
@Component
public class CollaboratorPortalRateLimiter {

    static final int MAX_FAILURES = 30;
    static final Duration WINDOW = Duration.ofMinutes(15);
    private static final int CLEANUP_THRESHOLD = 10_000;
    private static final String UNKNOWN_ADDRESS = "unknown";

    private final Map<String, Deque<Instant>> failuresByAddress = new ConcurrentHashMap<>();
    private final Clock clock;

    @Autowired
    public CollaboratorPortalRateLimiter() {
        this(Clock.systemUTC());
    }

    CollaboratorPortalRateLimiter(Clock clock) {
        this.clock = clock;
    }

    /** Recusa a tentativa quando o IP do request ja errou demais na janela. */
    public void assertAllowed() {
        assertAllowed(currentAddress());
    }

    public void recordFailure() {
        recordFailure(currentAddress());
    }

    void assertAllowed(String address) {
        Deque<Instant> failures = failuresByAddress.get(address);
        if (failures == null) {
            return;
        }
        synchronized (failures) {
            prune(failures, clock.instant());
            if (failures.size() >= MAX_FAILURES) {
                throw CollaboratorPortalException.tooManyAttempts();
            }
        }
    }

    void recordFailure(String address) {
        Instant now = clock.instant();
        Deque<Instant> failures = failuresByAddress.computeIfAbsent(address, key -> new ArrayDeque<>());
        synchronized (failures) {
            prune(failures, now);
            failures.addLast(now);
        }
        if (failuresByAddress.size() > CLEANUP_THRESHOLD) {
            removeExpired(now);
        }
    }

    private void removeExpired(Instant now) {
        failuresByAddress.entrySet().removeIf(entry -> {
            Deque<Instant> failures = entry.getValue();
            synchronized (failures) {
                prune(failures, now);
                return failures.isEmpty();
            }
        });
    }

    private static void prune(Deque<Instant> failures, Instant now) {
        Instant limit = now.minus(WINDOW);
        while (!failures.isEmpty() && !failures.peekFirst().isAfter(limit)) {
            failures.pollFirst();
        }
    }

    private static String currentAddress() {
        InetAddress address = ClientAddressResolver.current();
        return address != null ? address.getHostAddress() : UNKNOWN_ADDRESS;
    }
}
