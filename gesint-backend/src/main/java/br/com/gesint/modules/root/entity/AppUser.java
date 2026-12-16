package br.com.gesint.modules.root.entity;

import org.hibernate.annotations.Immutable;
import org.hibernate.envers.Audited;
import org.hibernate.envers.NotAudited;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

import br.com.gesint.core.entity.AuditEntity;

@Entity
@Audited
@Table(name = "app_user")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class AppUser extends AuditEntity {

    @Column(name = "collaborator_id")
    private UUID collaboratorId;

    private String name;

    @Column(nullable = false, unique = true, length = 100)
    private String username;

    @Column(nullable = false, unique = true, length = 200)
    private String email;

    /** Hashes de credencial nao vao para o historico: versoes antigas nao podem vazar via {@code _aud}. */
    @NotAudited
    @Column(name = "password_hash")
    private String passwordHash;

    /** Hash bcrypt do codigo de primeiro acesso/redefinicao ({@code AccessTokenSupport}). */
    @NotAudited
    @Column(name = "access_token_hash", length = 64)
    private String accessTokenHash;

    @NotAudited
    @Column(name = "access_token_expires_at")
    private OffsetDateTime accessTokenExpiresAt;

    @NotAudited
    @Column(name = "access_token_attempts", nullable = false)
    @Builder.Default
    private int accessTokenAttempts = 0;

    @NotAudited
    @Column(name = "access_token_sent_at")
    private OffsetDateTime accessTokenSentAt;

    @Column(name = "first_access_completed", nullable = false)
    @Builder.Default
    private boolean firstAccessCompleted = false;

    @NotAudited
    @Column(name = "last_login")
    private OffsetDateTime lastLogin;

    @Enumerated(EnumType.STRING)
    @Column(name = "report_pdf_delivery_mode", nullable = false, length = 20)
    @Builder.Default
    private PdfDeliveryModeEnum reportPdfDeliveryMode = PdfDeliveryModeEnum.DOWNLOAD;

    @Enumerated(EnumType.STRING)
    @Column(name = "assistant_open_mode", nullable = false, length = 20)
    @Builder.Default
    private AssistantOpenModeEnum assistantOpenMode = AssistantOpenModeEnum.SIDE;

    /**
     * Perfis do usuario em qualquer filial, somente leitura.
     *
     * A escrita e o escopo por filial vivem em {@link UserRoleAssignment}, porque a mesma tabela
     * de juncao carrega {@code company_id} e um @ManyToMany simples nao consegue representar isso.
     * Esta view continua servindo a perguntas que independem de filial, como "e administrador?".
     */
    @Immutable
    @NotAudited
    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(
            name = "user_role",
            joinColumns = @JoinColumn(name = "user_id"),
            inverseJoinColumns = @JoinColumn(name = "role_id"))
    @Builder.Default
    private Set<Role> roles = new HashSet<>();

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
