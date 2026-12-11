package br.com.gesint.modules.gp.collaboratorportal.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;
import org.hibernate.envers.Audited;
import org.hibernate.envers.NotAudited;

import java.time.OffsetDateTime;
import java.util.UUID;

import br.com.gesint.core.entity.AuditEntity;

/**
 * Conta do colaborador no Gesint Ponto. Isolada de {@code app_user}: sem RBAC do ERP.
 *
 * {@code pinHash} nulo significa primeiro acesso pendente, seja porque o colaborador ainda nao
 * entrou, seja porque o RH redefiniu o acesso. Contadores de erro e ultimo login ficam fora da
 * auditoria para que cada tentativa de login nao gere uma revisao.
 */
@Entity
@Audited
@Table(name = "collaborator_portal_account")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class CollaboratorPortalAccount extends AuditEntity {

    @Column(name = "collaborator_id", nullable = false)
    private UUID collaboratorId;

    @NotAudited
    @Column(name = "pin_hash", length = 100)
    private String pinHash;

    @Column(name = "pin_set_at")
    private OffsetDateTime pinSetAt;

    @NotAudited
    @Builder.Default
    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts = 0;

    @NotAudited
    @Builder.Default
    @Column(name = "lock_level", nullable = false)
    private int lockLevel = 0;

    @NotAudited
    @Column(name = "locked_until")
    private OffsetDateTime lockedUntil;

    @NotAudited
    @Column(name = "last_login_at")
    private OffsetDateTime lastLoginAt;

    public boolean isActivated() {
        return pinHash != null;
    }

    public boolean isLockedAt(OffsetDateTime now) {
        return lockedUntil != null && lockedUntil.isAfter(now);
    }
}
