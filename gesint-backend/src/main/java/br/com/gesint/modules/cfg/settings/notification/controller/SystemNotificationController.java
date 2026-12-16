package br.com.gesint.modules.cfg.settings.notification.controller;

import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import br.com.gesint.modules.cfg.settings.notification.dto.NotificationSummaryResponseDto;
import br.com.gesint.modules.cfg.settings.notification.dto.SystemNotificationResponseDto;
import br.com.gesint.modules.cfg.settings.notification.realtime.NotificationStreamHub;
import br.com.gesint.modules.cfg.settings.notification.service.SystemNotificationService;

@RestController
@RequestMapping("/api/v1/notifications")
public class SystemNotificationController {

    private final SystemNotificationService service;
    private final NotificationStreamHub streamHub;

    public SystemNotificationController(SystemNotificationService service, NotificationStreamHub streamHub) {
        this.service = service;
        this.streamHub = streamHub;
    }

    /** Aviso em tempo real do sino (SSE): so o tipo da notificacao; o conteudo vem de GET /notifications. */
    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        return streamHub.subscribe();
    }

    @GetMapping
    public NotificationSummaryResponseDto getSummary() {
        return service.getSummary();
    }

    @GetMapping("/mobile")
    public NotificationSummaryResponseDto getMobileSummary() {
        return service.getMobileSummary();
    }

    @PostMapping("/read-all")
    public NotificationSummaryResponseDto markAllAsRead() {
        return service.markAllAsRead();
    }

    @PostMapping("/{id}/read")
    public SystemNotificationResponseDto markAsRead(@PathVariable UUID id) {
        return service.markAsRead(id);
    }
}
