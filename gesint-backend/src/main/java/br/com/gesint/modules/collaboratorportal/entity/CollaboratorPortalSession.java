package br.com.gesint.modules.collaboratorportal.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

import java.time.OffsetDateTime;
import java.util.UUID;

import br.com.gesint.core.entity.AuditEntity;

/**
 * Um aparelho (navegador ou app) com sessao lembrada no Portal do Colaborador.
 *
 * {@code refreshJti} guarda o identificador do refresh token vigente: cada renovacao troca o
 * valor, e um refresh antigo apresentado de novo revoga a sessao inteira.
 */
@Entity
@Table(name = "collaborator_portal_session")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class CollaboratorPortalSession extends AuditEntity {

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    @Column(name = "device_label", length = 120)
    private String deviceLabel;

    @Column(name = "refresh_jti", nullable = false, length = 64)
    private String refreshJti;

    @Column(name = "last_used_at", nullable = false)
    private OffsetDateTime lastUsedAt;

    @Column(name = "last_ip", length = 64)
    private String lastIp;

    @Column(name = "expires_at", nullable = false)
    private OffsetDateTime expiresAt;

    @Column(name = "revoked_at")
    private OffsetDateTime revokedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "revoked_reason", length = 30)
    private CollaboratorPortalSessionRevokeReason revokedReason;

    public boolean isActiveAt(OffsetDateTime now) {
        return revokedAt == null && expiresAt.isAfter(now);
    }
}
