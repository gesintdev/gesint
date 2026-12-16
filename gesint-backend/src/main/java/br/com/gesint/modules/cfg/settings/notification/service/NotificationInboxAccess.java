package br.com.gesint.modules.cfg.settings.notification.service;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import br.com.gesint.core.security.AuthorityWildcards;
import br.com.gesint.modules.gp.notification.service.AttendanceHealthService;
import br.com.gesint.modules.rh.person.jobvacancyapplication.service.JobVacancyApplicationKanbanSlaReminderService;

/**
 * Quem enxerga cada notificacao da caixa do RH ({@code recipient_user_id} nulo). Cada tipo tem a permissao da
 * tela para onde ele leva: o pedido de ajuste de ponto so aparece para quem ve "Solicitacoes de ajuste", nao
 * para quem so cuida de ferias ou de recrutamento. Tipo sem dono aqui segue a regra geral (qualquer acesso de
 * gestao).
 */
public final class NotificationInboxAccess {

    public static final String NOTIFICATION_READ = "notification:read";
    public static final String NOTIFICATION_WRITE = "notification:write";

    /** Permissao exigida por tipo de notificacao da caixa do RH. */
    public static final Map<String, String> AUTHORITY_BY_TYPE = Map.of(
            SystemNotificationService.ATTENDANCE_ADJUSTMENT_REQUEST, "attendancerequest:read",
            SystemNotificationService.VACATION_DUE, "leave:read",
            AttendanceHealthService.HEALTH_SUMMARY, "attendance:read",
            JobVacancyApplicationKanbanSlaReminderService.NOTIFICATION_TYPE, "jobvacancyapplication:read",
            SystemNotificationService.JOB_APPLICATION_RECEIVED, "jobvacancyapplication:read");

    /** Acesso de gestao: abre a caixa do RH e, sozinho, os tipos sem dono em {@link #AUTHORITY_BY_TYPE}. */
    public static final List<String> MANAGEMENT_AUTHORITIES = List.of(
            "attendance:read",
            "attendancerequest:read",
            "leave:read",
            "collaborator:read",
            "admission:read",
            "jobvacancyapplication:read");

    private NotificationInboxAccess() {}

    public static boolean isManager(Collection<String> authorities) {
        if (authorities == null) {
            return false;
        }
        if (AuthorityWildcards.grantsAllStrings(authorities)) {
            return true;
        }
        return MANAGEMENT_AUTHORITIES.stream().anyMatch(authorities::contains);
    }

    /** Tipos com dono que essas permissoes enxergam. */
    public static Set<String> readableTypes(Collection<String> authorities) {
        Set<String> types = new LinkedHashSet<>();
        if (authorities == null) {
            return types;
        }
        boolean all = AuthorityWildcards.grantsAllStrings(authorities);
        AUTHORITY_BY_TYPE.forEach((type, authority) -> {
            if (all || authorities.contains(authority)) {
                types.add(type);
            }
        });
        return types;
    }

    public static boolean canRead(Collection<String> authorities, String notificationType) {
        String required = AUTHORITY_BY_TYPE.get(notificationType);
        if (required == null) {
            return isManager(authorities);
        }
        return AuthorityWildcards.grantsAllStrings(authorities) || authorities.contains(required);
    }

    /**
     * Quem tem acesso de gestao recebe o sino, mesmo que o perfil nao marque "Notificacoes": sem isso o aviso
     * de um pedido pendente nunca chega a quem precisa decidir.
     */
    public static void grantBell(Set<String> authorities) {
        if (isManager(authorities)) {
            authorities.add(NOTIFICATION_READ);
            authorities.add(NOTIFICATION_WRITE);
        }
    }
}
