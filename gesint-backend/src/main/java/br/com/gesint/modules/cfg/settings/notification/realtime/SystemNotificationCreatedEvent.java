package br.com.gesint.modules.cfg.settings.notification.realtime;

import java.util.UUID;

/**
 * Notificacao gravada. Publicado dentro da transacao; o aviso em tempo real so sai depois do commit
 * ({@link NotificationStreamListener}).
 *
 * @param tenantSchema schema do tenant em que a notificacao foi gravada
 * @param notificationType tipo, para saber quem pode ve-la ({@code NotificationInboxAccess})
 * @param recipientUserId dono da notificacao pessoal; nulo para a caixa do RH
 */
public record SystemNotificationCreatedEvent(String tenantSchema, String notificationType, UUID recipientUserId) {}
