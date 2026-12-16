package br.com.gesint.admin.modules.root.service;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import br.com.gesint.admin.core.entity.StatusEnum;
import br.com.gesint.admin.core.security.SlidingWindowLimiter;
import br.com.gesint.admin.modules.adminuser.entity.AdminUser;
import br.com.gesint.admin.modules.adminuser.repository.AdminUserRepository;
import br.com.gesint.admin.modules.platformemail.service.PlatformOutboundMail;
import br.com.gesint.admin.modules.root.exception.AuthException;
import br.com.gesint.admin.modules.root.security.AccessCodeAttemptCounter;
import br.com.gesint.admin.modules.root.security.AccessTokenSupport;

/**
 * Codigo de 6 numeros do primeiro acesso e da redefinicao de senha do Gesint Admin.
 *
 * Mesmas regras do gesint-backend: so vale junto com o e-mail, expira, aceita
 * {@link AccessTokenSupport#MAX_ATTEMPTS} conferencias e e de uso unico. O pedido de codigo nao revela se o
 * e-mail existe e nao mexe na senha atual: ela so muda quando o codigo e usado.
 */
@Service
public class PasswordAccessCodeService {

    private final AdminUserRepository adminUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final AccessCodeAttemptCounter attemptCounter;
    private final PlatformOutboundMail platformOutboundMail;
    private final Clock clock;
    private final SlidingWindowLimiter sendLimiter;
    private final SlidingWindowLimiter checkLimiter;
    /** Conferido quando o e-mail nao existe: a resposta leva o mesmo tempo e nao denuncia a conta. */
    private final String decoyHash;

    @Autowired
    public PasswordAccessCodeService(
            AdminUserRepository adminUserRepository,
            PasswordEncoder passwordEncoder,
            AccessCodeAttemptCounter attemptCounter,
            PlatformOutboundMail platformOutboundMail) {
        this(adminUserRepository, passwordEncoder, attemptCounter, platformOutboundMail, Clock.systemUTC());
    }

    PasswordAccessCodeService(
            AdminUserRepository adminUserRepository,
            PasswordEncoder passwordEncoder,
            AccessCodeAttemptCounter attemptCounter,
            PlatformOutboundMail platformOutboundMail,
            Clock clock) {
        this.adminUserRepository = adminUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.attemptCounter = attemptCounter;
        this.platformOutboundMail = platformOutboundMail;
        this.clock = clock;
        this.sendLimiter = new SlidingWindowLimiter(10, Duration.ofMinutes(10), clock);
        this.checkLimiter = new SlidingWindowLimiter(30, Duration.ofMinutes(10), clock);
        this.decoyHash = passwordEncoder.encode(AccessTokenSupport.generateCode());
    }

    /**
     * Gera um codigo novo para o usuario (o anterior deixa de valer) e devolve o texto claro para o e-mail.
     * Quem chama grava o usuario.
     */
    public String issue(AdminUser user, Duration ttl) {
        String code = AccessTokenSupport.generateCode();
        user.issueAccessCode(passwordEncoder.encode(code), now(), ttl);
        return code;
    }

    /** "Esqueci a senha": envia um codigo se o e-mail tiver conta. Responde igual nos dois casos. */
    public void requestReset(String email) {
        throttle(sendLimiter);
        String address = AccessTokenSupport.normalizeEmail(email);
        if (address.isEmpty()) {
            return;
        }
        var user = adminUserRepository.findActiveByEmail(address, StatusEnum.DELETED).orElse(null);
        OffsetDateTime sentAt = user == null ? null : user.getAccessTokenSentAt();
        if (user == null || (sentAt != null && sentAt.plus(AccessTokenSupport.RESEND_COOLDOWN).isAfter(now()))) {
            // Mesmo custo de gerar um codigo: o tempo de resposta nao conta se o e-mail tem conta.
            passwordEncoder.encode(AccessTokenSupport.generateCode());
            return;
        }
        String code = issue(user, AccessTokenSupport.RESET_TTL);
        adminUserRepository.save(user);
        platformOutboundMail.sendAdminPasswordReset(user.getEmail(), code, AccessTokenSupport.RESET_TTL);
    }

    /**
     * Confere e-mail + codigo e devolve o usuario. Codigo errado, vencido, ja usado ou e-mail sem conta dao o
     * mesmo erro; passou do limite de tentativas, so um codigo novo resolve.
     */
    public AdminUser verify(String email, String code) {
        throttle(checkLimiter);
        String digits = AccessTokenSupport.normalizeCode(code);
        AdminUser user = adminUserRepository
                .findActiveByEmail(AccessTokenSupport.normalizeEmail(email), StatusEnum.DELETED)
                .orElse(null);
        if (user == null || !hasPendingCode(user)) {
            passwordEncoder.matches(digits == null ? "" : digits, decoyHash);
            throw AuthException.invalidAccessToken();
        }
        if (attemptCounter.register(user.getId()) > AccessTokenSupport.MAX_ATTEMPTS) {
            throw AuthException.accessCodeAttempts();
        }
        if (digits == null || !passwordEncoder.matches(digits, user.getAccessTokenHash())) {
            throw AuthException.invalidAccessToken();
        }
        return user;
    }

    private boolean hasPendingCode(AdminUser user) {
        OffsetDateTime expiresAt = user.getAccessTokenExpiresAt();
        return user.getAccessTokenHash() != null && expiresAt != null && expiresAt.isAfter(now());
    }

    private OffsetDateTime now() {
        return OffsetDateTime.now(clock);
    }

    private static void throttle(SlidingWindowLimiter limiter) {
        if (!limiter.tryAcquire(SlidingWindowLimiter.currentAddress())) {
            throw AuthException.tooManyRequests();
        }
    }
}
