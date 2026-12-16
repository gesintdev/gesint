package br.com.gesint.modules.cfg.settings.notification.realtime;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import br.com.gesint.modules.cfg.settings.notification.service.SystemNotificationService;

class NotificationStreamHubTest {

    private static final String RECEIVED = SystemNotificationService.JOB_APPLICATION_RECEIVED;

    private static NotificationStreamHub.Subscriber subscriber(UUID userId, String... authorities) {
        return new NotificationStreamHub.Subscriber(userId, Set.of(authorities), null);
    }

    @Test
    void candidaturaSoChegaParaQuemVeCandidaturas() {
        SystemNotificationCreatedEvent event = new SystemNotificationCreatedEvent("public", RECEIVED, null);

        assertThat(NotificationStreamHub.canReceive(
                subscriber(UUID.randomUUID(), "notification:read", "jobvacancyapplication:read"), event)).isTrue();
        // Gestor de ponto ou ferias abre a caixa do RH, mas nao ve candidaturas.
        assertThat(NotificationStreamHub.canReceive(
                subscriber(UUID.randomUUID(), "notification:read", "attendance:read", "leave:read"), event)).isFalse();
        // Colaborador comum: so a caixa pessoal.
        assertThat(NotificationStreamHub.canReceive(subscriber(UUID.randomUUID(), "notification:read"), event))
                .isFalse();
    }

    @Test
    void notificacaoPessoalSoChegaParaODono() {
        UUID owner = UUID.randomUUID();
        SystemNotificationCreatedEvent event =
                new SystemNotificationCreatedEvent("public", SystemNotificationService.ATTENDANCE_REQUEST_REVIEWED, owner);

        assertThat(NotificationStreamHub.canReceive(subscriber(owner, "notification:read"), event)).isTrue();
        assertThat(NotificationStreamHub.canReceive(
                subscriber(UUID.randomUUID(), "notification:read", "jobvacancyapplication:read", "attendance:read"),
                event)).isFalse();
    }
}
