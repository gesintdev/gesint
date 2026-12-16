package br.com.gesint.modules.cfg.settings.notification.exception;

import org.springframework.http.HttpStatus;

import br.com.gesint.core.exception.BusinessException;

public final class NotificationException {

    private NotificationException() {}

    public static BusinessException notFound() {
        return new BusinessException(
                NotificationExceptions.NOTIFICATION_NOT_FOUND,
                NotificationExceptions.NOTIFICATION_NOT_FOUND_MSG,
                HttpStatus.NOT_FOUND);
    }

    public static BusinessException streamUnavailable() {
        return new BusinessException(
                NotificationExceptions.NOTIFICATION_STREAM_UNAVAILABLE,
                NotificationExceptions.NOTIFICATION_STREAM_UNAVAILABLE_MSG,
                HttpStatus.TOO_MANY_REQUESTS);
    }
}
