package br.com.gesint.modules.cfg.settings.notification.realtime;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** Avisa o sino so depois do commit: uma transacao desfeita nunca anuncia notificacao que nao existe. */
@Component
public class NotificationStreamListener {

    private final NotificationStreamHub hub;

    public NotificationStreamListener(NotificationStreamHub hub) {
        this.hub = hub;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onCreated(SystemNotificationCreatedEvent event) {
        hub.publish(event);
    }
}
