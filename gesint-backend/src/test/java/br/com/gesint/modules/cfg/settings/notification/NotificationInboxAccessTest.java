package br.com.gesint.modules.cfg.settings.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;

import br.com.gesint.modules.cfg.settings.notification.service.NotificationInboxAccess;
import br.com.gesint.modules.cfg.settings.notification.service.SystemNotificationService;

class NotificationInboxAccessTest {

    @Test
    void adjustmentRequestsNeedTheAdjustmentRequestsPermission() {
        String type = SystemNotificationService.ATTENDANCE_ADJUSTMENT_REQUEST;
        assertThat(NotificationInboxAccess.canRead(Set.of("attendancerequest:read"), type)).isTrue();
        assertThat(NotificationInboxAccess.canRead(Set.of("*"), type)).isTrue();
        assertThat(NotificationInboxAccess.canRead(Set.of("leave:read", "attendance:read", "collaborator:read"), type))
                .isFalse();
    }

    @Test
    void unownedTypesKeepTheGeneralManagementRule() {
        assertThat(NotificationInboxAccess.canRead(Set.of("admission:read"), "SOME_FUTURE_TYPE")).isTrue();
        assertThat(NotificationInboxAccess.canRead(Set.of("notification:read"), "SOME_FUTURE_TYPE")).isFalse();
    }

    @Test
    void managersGetTheBellEvenWithoutNotificationsInTheProfile() {
        Set<String> reviewer = new LinkedHashSet<>(List.of("attendancerequest:read"));
        NotificationInboxAccess.grantBell(reviewer);
        assertThat(reviewer).contains("notification:read", "notification:write");

        Set<String> other = new LinkedHashSet<>(List.of("payroll:read"));
        NotificationInboxAccess.grantBell(other);
        assertThat(other).doesNotContain("notification:read");
    }
}
