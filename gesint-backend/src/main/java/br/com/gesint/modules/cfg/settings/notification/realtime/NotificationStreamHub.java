package br.com.gesint.modules.cfg.settings.notification.realtime;

import java.io.IOException;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.modules.cfg.settings.notification.exception.NotificationException;
import br.com.gesint.modules.cfg.settings.notification.service.NotificationInboxAccess;

/**
 * Aviso em tempo real do sino (SSE). Cada usuario logado mantem uma conexao; quando uma notificacao e gravada,
 * quem pode ve-la recebe so o tipo dela ({@code event: notification}) e o web busca o sino pela API de sempre,
 * que aplica permissao e filial. Nenhum dado da notificacao passa pelo fluxo.
 *
 * <p>As conexoes ficam na memoria desta instancia: com mais de uma instancia do backend, o aviso precisa de um
 * canal compartilhado (ex.: LISTEN/NOTIFY do Postgres). O polling do sino continua como garantia.
 */
@Component
public class NotificationStreamHub {

    private static final Logger log = LoggerFactory.getLogger(NotificationStreamHub.class);

    /** A conexao fecha sozinha e o web reconecta: a cada reconexao o token e as permissoes sao conferidos de novo. */
    static final long STREAM_TIMEOUT_MS = 10 * 60_000L;
    /** Abas abertas por usuario. */
    static final int MAX_STREAMS_PER_USER = 5;
    static final int MAX_STREAMS = 5_000;

    private final Map<String, Set<Subscriber>> subscribersByTenant = new ConcurrentHashMap<>();

    record Subscriber(UUID userId, Set<String> authorities, SseEmitter emitter) {}

    @PreAuthorize("hasAuthority('notification:read')")
    public SseEmitter subscribe() {
        String tenant = TenantContextHolder.getOptional()
                .map(TenantContext::schema)
                .orElseThrow(NotificationException::notFound);
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        UUID userId = auth != null && auth.getPrincipal() instanceof UUID id ? id : null;
        if (userId == null) {
            throw NotificationException.notFound();
        }
        Set<String> authorities = auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(Objects::nonNull)
                .collect(Collectors.toUnmodifiableSet());

        Set<Subscriber> tenantSubscribers = subscribersByTenant.computeIfAbsent(tenant, key -> ConcurrentHashMap.newKeySet());
        long sameUser = tenantSubscribers.stream().filter(item -> item.userId().equals(userId)).count();
        if (sameUser >= MAX_STREAMS_PER_USER || totalStreams() >= MAX_STREAMS) {
            throw NotificationException.streamUnavailable();
        }

        SseEmitter emitter = new SseEmitter(STREAM_TIMEOUT_MS);
        Subscriber subscriber = new Subscriber(userId, authorities, emitter);
        tenantSubscribers.add(subscriber);
        Runnable remove = () -> tenantSubscribers.remove(subscriber);
        emitter.onCompletion(remove);
        emitter.onTimeout(() -> {
            remove.run();
            emitter.complete();
        });
        emitter.onError(error -> remove.run());
        // Primeira mensagem: confirma a conexao para o web (e atravessa proxies que seguram a resposta vazia).
        send(subscriber, SseEmitter.event().name("ready").data("{}"), tenantSubscribers);
        return emitter;
    }

    /** Avisa quem pode ver a notificacao. Notificacao pessoal: so o dono. */
    public void publish(SystemNotificationCreatedEvent event) {
        Set<Subscriber> tenantSubscribers = subscribersByTenant.get(event.tenantSchema());
        if (tenantSubscribers == null || tenantSubscribers.isEmpty()) {
            return;
        }
        String data = "{\"type\":\"" + safeType(event.notificationType()) + "\"}";
        for (Subscriber subscriber : tenantSubscribers) {
            if (canReceive(subscriber, event)) {
                send(subscriber, SseEmitter.event().name("notification").data(data), tenantSubscribers);
            }
        }
    }

    /** Comentario SSE a cada 25 s: sem trafego, proxies (Cloudflare: 100 s) derrubam a conexao. */
    @Scheduled(fixedDelay = 25_000L, initialDelay = 25_000L)
    public void heartbeat() {
        subscribersByTenant.values().forEach(tenantSubscribers -> tenantSubscribers.forEach(
                subscriber -> send(subscriber, SseEmitter.event().comment("ping"), tenantSubscribers)));
    }

    int totalStreams() {
        return subscribersByTenant.values().stream().mapToInt(Set::size).sum();
    }

    static boolean canReceive(Subscriber subscriber, SystemNotificationCreatedEvent event) {
        if (event.recipientUserId() != null) {
            return event.recipientUserId().equals(subscriber.userId());
        }
        return NotificationInboxAccess.isManager(subscriber.authorities())
                && NotificationInboxAccess.canRead(subscriber.authorities(), event.notificationType());
    }

    /** O tipo e uma constante do backend; mesmo assim so sai com [A-Z0-9_]. */
    private static String safeType(String type) {
        return type == null ? "" : type.replaceAll("[^A-Z0-9_]", "");
    }

    private static void send(Subscriber subscriber, SseEmitter.SseEventBuilder event, Set<Subscriber> owner) {
        try {
            subscriber.emitter().send(event);
        } catch (IOException | IllegalStateException ex) {
            // Aba fechada ou conexao caida: tira da lista; o web reconecta quando voltar.
            owner.remove(subscriber);
            log.debug("Notification stream closed: {}", ex.getMessage());
        }
    }
}
