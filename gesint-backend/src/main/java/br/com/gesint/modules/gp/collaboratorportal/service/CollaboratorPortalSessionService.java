package br.com.gesint.modules.gp.collaboratorportal.service;

import io.jsonwebtoken.Claims;

import java.net.InetAddress;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import br.com.gesint.core.audit.trail.ClientAddressResolver;
import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.security.JwtService;
import br.com.gesint.core.tenant.TenantAuthValidator;
import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalSessionResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.dto.CollaboratorPortalTokenResponseDto;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalAccount;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalSession;
import br.com.gesint.modules.gp.collaboratorportal.entity.CollaboratorPortalSessionRevokeReason;
import br.com.gesint.modules.gp.collaboratorportal.exception.CollaboratorPortalException;
import br.com.gesint.modules.gp.collaboratorportal.repository.CollaboratorPortalAccountRepository;
import br.com.gesint.modules.gp.collaboratorportal.repository.CollaboratorPortalSessionRepository;
import br.com.gesint.modules.rh.person.collaborators.people.entity.Collaborator;
import br.com.gesint.modules.rh.person.collaborators.people.repository.CollaboratorRepository;

/**
 * Sessoes por aparelho do Gesint Ponto: abertura, renovacao com rotacao do refresh, listagem e
 * revogacao. Uma sessao dura {@link #SESSION_LIFETIME} e e renovada a cada uso.
 */
@Service
public class CollaboratorPortalSessionService {

    public static final Duration SESSION_LIFETIME = Duration.ofDays(90);
    private static final String DEFAULT_DEVICE_LABEL = "Navegador";
    private static final int DEVICE_LABEL_MAX = 120;

    private final CollaboratorPortalSessionRepository sessionRepository;
    private final CollaboratorPortalAccountRepository accountRepository;
    private final CollaboratorRepository collaboratorRepository;
    private final JwtService jwtService;
    private final TenantAuthValidator tenantAuthValidator;

    public CollaboratorPortalSessionService(
            CollaboratorPortalSessionRepository sessionRepository,
            CollaboratorPortalAccountRepository accountRepository,
            CollaboratorRepository collaboratorRepository,
            JwtService jwtService,
            TenantAuthValidator tenantAuthValidator) {
        this.sessionRepository = sessionRepository;
        this.accountRepository = accountRepository;
        this.collaboratorRepository = collaboratorRepository;
        this.jwtService = jwtService;
        this.tenantAuthValidator = tenantAuthValidator;
    }

    @Transactional
    public CollaboratorPortalTokenResponseDto open(
            CollaboratorPortalAccount account, Collaborator collaborator, String deviceLabel) {
        OffsetDateTime now = OffsetDateTime.now();
        CollaboratorPortalSession session = CollaboratorPortalSession.builder()
                .status(StatusEnum.ACTIVE)
                .accountId(account.getId())
                .deviceLabel(normalizeDeviceLabel(deviceLabel))
                .refreshJti(newJti())
                .lastUsedAt(now)
                .lastIp(currentIp())
                .expiresAt(now.plus(SESSION_LIFETIME))
                .build();
        session = sessionRepository.save(session);
        return issueTokens(account, collaborator, session);
    }

    /**
     * Troca o refresh por um novo. Refresh com {@code jti} diferente do gravado e reuso de um token
     * ja trocado: a sessao inteira cai, porque o token pode ter sido copiado.
     */
    @Transactional(noRollbackFor = CollaboratorPortalException.class)
    public CollaboratorPortalTokenResponseDto refresh(String refreshToken) {
        Claims claims = jwtService.parseCollaboratorRefreshToken(refreshToken)
                .orElseThrow(CollaboratorPortalException::unauthorized);
        tenantAuthValidator.assertTokenMatchesCurrentTenant(tenantIdOf(claims));

        UUID accountId = uuidOf(claims.getSubject());
        UUID sessionId = uuidOf(claims.get(JwtService.CLAIM_SESSION_ID, String.class));
        CollaboratorPortalSession session = sessionRepository
                .findByIdAndAccountId(sessionId, accountId)
                .orElseThrow(CollaboratorPortalException::unauthorized);

        OffsetDateTime now = OffsetDateTime.now();
        if (!session.isActiveAt(now)) {
            throw CollaboratorPortalException.unauthorized();
        }
        if (!session.getRefreshJti().equals(claims.get("jti", String.class))) {
            revoke(session, CollaboratorPortalSessionRevokeReason.REUSE_DETECTED, now);
            throw CollaboratorPortalException.unauthorized();
        }

        CollaboratorPortalAccount account = accountRepository
                .findByIdAndStatusNot(accountId, StatusEnum.DELETED)
                .filter(CollaboratorPortalAccount::isActivated)
                .orElseThrow(CollaboratorPortalException::unauthorized);
        Collaborator collaborator = collaboratorRepository
                .findByIdAndStatusNot(account.getCollaboratorId(), StatusEnum.DELETED)
                .filter(found -> found.getStatus() == StatusEnum.ACTIVE)
                .orElse(null);
        if (collaborator == null) {
            revoke(session, CollaboratorPortalSessionRevokeReason.COLLABORATOR_INACTIVE, now);
            throw CollaboratorPortalException.unauthorized();
        }

        session.setRefreshJti(newJti());
        session.setLastUsedAt(now);
        session.setLastIp(currentIp());
        session.setExpiresAt(now.plus(SESSION_LIFETIME));
        session = sessionRepository.save(session);
        return issueTokens(account, collaborator, session);
    }

    @Transactional(readOnly = true)
    public List<CollaboratorPortalSessionResponseDto> listActive(UUID accountId, UUID currentSessionId) {
        return sessionRepository
                .findAllByAccountIdAndRevokedAtIsNullAndExpiresAtAfterOrderByLastUsedAtDesc(
                        accountId, OffsetDateTime.now())
                .stream()
                .map(session -> CollaboratorPortalSessionResponseDto.builder()
                        .id(session.getId())
                        .deviceLabel(session.getDeviceLabel())
                        .createdAt(session.getCreatedAt())
                        .lastUsedAt(session.getLastUsedAt())
                        .current(session.getId().equals(currentSessionId))
                        .build())
                .toList();
    }

    @Transactional(readOnly = true)
    public long countActive(UUID accountId) {
        return sessionRepository.countByAccountIdAndRevokedAtIsNullAndExpiresAtAfter(accountId, OffsetDateTime.now());
    }

    @Transactional
    public void revoke(UUID accountId, UUID sessionId, CollaboratorPortalSessionRevokeReason reason) {
        CollaboratorPortalSession session = sessionRepository
                .findByIdAndAccountId(sessionId, accountId)
                .filter(found -> found.getRevokedAt() == null)
                .orElseThrow(CollaboratorPortalException::sessionNotFound);
        revoke(session, reason, OffsetDateTime.now());
    }

    /** Revoga todas as sessoes abertas da conta, menos {@code keepSessionId} (pode ser nulo). */
    @Transactional
    public void revokeAll(UUID accountId, CollaboratorPortalSessionRevokeReason reason, UUID keepSessionId) {
        OffsetDateTime now = OffsetDateTime.now();
        for (CollaboratorPortalSession session : sessionRepository.findAllByAccountIdAndRevokedAtIsNull(accountId)) {
            if (!session.getId().equals(keepSessionId)) {
                revoke(session, reason, now);
            }
        }
    }

    private void revoke(
            CollaboratorPortalSession session, CollaboratorPortalSessionRevokeReason reason, OffsetDateTime now) {
        session.setRevokedAt(now);
        session.setRevokedReason(reason);
        sessionRepository.save(session);
    }

    private CollaboratorPortalTokenResponseDto issueTokens(
            CollaboratorPortalAccount account, Collaborator collaborator, CollaboratorPortalSession session) {
        TenantContext tenant = TenantContextHolder.getOptional().orElse(null);
        UUID tenantId = tenant != null ? tenant.clientId() : null;
        String tenantSlug = tenant != null ? tenant.slug() : null;
        String access = jwtService.generateCollaboratorAccessToken(
                account.getId(), collaborator.getId(), session.getId(), tenantId, tenantSlug);
        String refresh = jwtService.generateCollaboratorRefreshToken(
                account.getId(),
                session.getId(),
                session.getRefreshJti(),
                session.getExpiresAt().toInstant(),
                tenantId,
                tenantSlug);
        return CollaboratorPortalTokenResponseDto.builder()
                .accessToken(access)
                .refreshToken(refresh)
                .tokenType("Bearer")
                .expiresInSeconds(jwtService.accessTokenSeconds())
                .refreshExpiresAt(session.getExpiresAt())
                .tenantSlug(tenantSlug)
                .companyName(tenant != null ? tenant.name() : null)
                .collaboratorName(displayName(collaborator))
                .build();
    }

    static String displayName(Collaborator collaborator) {
        return StringUtils.hasText(collaborator.getSocialName())
                ? collaborator.getSocialName().trim()
                : collaborator.getFullName();
    }

    private static String normalizeDeviceLabel(String deviceLabel) {
        if (!StringUtils.hasText(deviceLabel)) {
            return DEFAULT_DEVICE_LABEL;
        }
        String trimmed = deviceLabel.trim();
        return trimmed.length() > DEVICE_LABEL_MAX ? trimmed.substring(0, DEVICE_LABEL_MAX) : trimmed;
    }

    private static String newJti() {
        return UUID.randomUUID().toString();
    }

    private static String currentIp() {
        InetAddress address = ClientAddressResolver.current();
        return address != null ? address.getHostAddress() : null;
    }

    private static UUID tenantIdOf(Claims claims) {
        String value = claims.get(JwtService.CLAIM_TENANT_ID, String.class);
        return StringUtils.hasText(value) ? uuidOf(value) : null;
    }

    private static UUID uuidOf(String value) {
        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw CollaboratorPortalException.unauthorized();
        }
    }
}
