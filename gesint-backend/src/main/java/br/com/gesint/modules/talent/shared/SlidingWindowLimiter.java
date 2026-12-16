package br.com.gesint.modules.talent.shared;

import java.net.InetAddress;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import br.com.gesint.core.audit.trail.ClientAddressResolver;

/**
 * Limite de tentativas por chave (normalmente o IP) numa janela deslizante. Em memoria, como o limite do
 * Portal do Colaborador: o backend roda em uma instancia. Usado pelas rotas publicas do Portal de Vagas.
 */
public final class SlidingWindowLimiter {

    private static final int CLEANUP_THRESHOLD = 10_000;

    private final int max;
    private final Duration window;
    private final Clock clock;
    private final Map<String, Deque<Instant>> byKey = new ConcurrentHashMap<>();

    public SlidingWindowLimiter(int max, Duration window, Clock clock) {
        this.max = max;
        this.window = window;
        this.clock = clock;
    }

    /** IP do pedido atual, como o resto do backend o resolve (atras do proxy). */
    public static String currentAddress() {
        InetAddress address = ClientAddressResolver.current();
        return address != null ? address.getHostAddress() : "unknown";
    }

    /** {@code true} quando a chave ja chegou ao limite na janela. So confere: nao conta tentativa. */
    public boolean isBlocked(String key) {
        Deque<Instant> attempts = byKey.get(key);
        if (attempts == null) {
            return false;
        }
        Instant cutoff = clock.instant().minus(window);
        synchronized (attempts) {
            while (!attempts.isEmpty() && attempts.peekFirst().isBefore(cutoff)) {
                attempts.pollFirst();
            }
            return attempts.size() >= max;
        }
    }

    /** Conta uma tentativa sem conferir o limite (ex.: login recusado, conferido antes com {@link #isBlocked}). */
    public void record(String key) {
        Instant now = clock.instant();
        Deque<Instant> attempts = byKey.computeIfAbsent(key, ignored -> new ArrayDeque<>());
        synchronized (attempts) {
            attempts.addLast(now);
        }
        sweep(now);
    }

    /** Esquece as tentativas da chave (ex.: login certo zera as falhas daquela conta). */
    public void clear(String key) {
        byKey.remove(key);
    }

    /** Conta a tentativa; {@code false} quando a chave ja passou do limite na janela. */
    public boolean tryAcquire(String key) {
        Instant now = clock.instant();
        Deque<Instant> attempts = byKey.computeIfAbsent(key, ignored -> new ArrayDeque<>());
        boolean allowed;
        synchronized (attempts) {
            while (!attempts.isEmpty() && attempts.peekFirst().isBefore(now.minus(window))) {
                attempts.pollFirst();
            }
            allowed = attempts.size() < max;
            if (allowed) {
                attempts.addLast(now);
            }
        }
        sweep(now);
        return allowed;
    }

    /** Muitas chaves em memoria: descarta as que nao tem tentativa na janela. */
    private void sweep(Instant now) {
        if (byKey.size() > CLEANUP_THRESHOLD) {
            byKey.entrySet().removeIf(entry -> {
                synchronized (entry.getValue()) {
                    Instant last = entry.getValue().peekLast();
                    return last == null || last.isBefore(now.minus(window));
                }
            });
        }
    }
}
