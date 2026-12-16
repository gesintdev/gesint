package br.com.gesint.admin.modules.adminuser.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

import java.time.Duration;
import java.time.OffsetDateTime;

import br.com.gesint.admin.core.entity.AuditEntity;

@Entity
@Table(schema = "admin", name = "admin_user")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class AdminUser extends AuditEntity {

    @Column(nullable = false, unique = true, length = 100)
    private String username;

    @Column(nullable = false, unique = true, length = 200)
    private String email;

    @Column(name = "password_hash")
    private String passwordHash;

    /** Hash bcrypt do codigo de primeiro acesso/redefinicao ({@code AccessTokenSupport}). */
    @Column(name = "access_token_hash", length = 64)
    private String accessTokenHash;

    @Column(name = "access_token_expires_at")
    private OffsetDateTime accessTokenExpiresAt;

    @Column(name = "access_token_attempts", nullable = false)
    @Builder.Default
    private int accessTokenAttempts = 0;

    @Column(name = "access_token_sent_at")
    private OffsetDateTime accessTokenSentAt;

    @Column(name = "first_access_completed", nullable = false)
    @Builder.Default
    private boolean firstAccessCompleted = false;

    @Column(name = "full_name", nullable = false, length = 200)
    private String fullName;

    @Column(name = "last_login")
    private OffsetDateTime lastLogin;

    /** Troca o codigo pendente por um novo: o anterior deixa de valer e as tentativas recomecam. */
    public void issueAccessCode(String codeHash, OffsetDateTime now, Duration ttl) {
        this.accessTokenHash = codeHash;
        this.accessTokenExpiresAt = now.plus(ttl);
        this.accessTokenAttempts = 0;
        this.accessTokenSentAt = now;
    }

    public void clearAccessCode() {
        this.accessTokenHash = null;
        this.accessTokenExpiresAt = null;
        this.accessTokenAttempts = 0;
        this.accessTokenSentAt = null;
    }
}
