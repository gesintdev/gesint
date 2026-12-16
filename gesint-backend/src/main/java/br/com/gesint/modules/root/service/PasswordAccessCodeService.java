package br.com.gesint.modules.root.service;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.mail.AccountAccessMailer;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.exception.AuthException;
import br.com.gesint.modules.root.repository.AppUserRepository;
import br.com.gesint.modules.root.security.AccessCodeAttemptCounter;
import br.com.gesint.modules.root.security.AccessTokenSupport;
import br.com.gesint.modules.talent.shared.SlidingWindowLimiter;

/**
 * Codigo de 6 numeros do primeiro acesso e da redefinicao de senha do ERP.
 *
 * Mesmas regras do codigo da Conta Gesint: so vale junto com o e-mail, expira, aceita
 * {@link AccessTokenSupport#MAX_ATTEMPTS} conferencias e e de uso unico. O pedido de codigo nao revela se o
 * e-mail existe e nao mexe na senha atual: ela so muda quando o codigo e usado.
 */
@Service
public class PasswordAccessCodeService {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final AccessCodeAttemptCounter attemptCounter;
    private final AccountAccessMailer accountAccessMailer;
    private final Clock clock;
    private final SlidingWindowLimiter sendLimiter;
    private final SlidingWindowLimiter checkLimiter;
    /** Conferido quando o e-mail nao existe: a resposta leva o mesmo tempo e nao denuncia a conta. */
    private final String decoyHash;

    @Autowired
    public PasswordAccessCodeService(
            AppUserRepository appUserRepository,
            PasswordEncoder passwordEncoder,
            AccessCodeAttemptCounter attemptCounter,
            AccountAccessMailer accountAccessMailer) {
        this(appUserRepository, passwordEncoder, attemptCounter, accountAccessMailer, Clock.systemUTC());
    }

    PasswordAccessCodeService(
            AppUserRepository appUserRepository,
            PasswordEncoder passwordEncoder,
            AccessCodeAttemptCounter attemptCounter,
            AccountAccessMailer accountAccessMailer,
            Clock clock) {
        this.appUserRepository = appUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.attemptCounter = attemptCounter;
        this.accountAccessMailer = accountAccessMailer;
        this.clock = clock;
        this.sendLimiter = new SlidingWindowLimiter(10, Duration.ofMinutes(10), clock);
        this.checkLimiter = new SlidingWindowLimiter(30, Duration.ofMinutes(10), clock);
        this.decoyHash = passwordEncoder.encode(AccessTokenSupport.generateCode());
    }

    /**
     * Gera um codigo novo para o usuario (o anterior deixa de valer) e devolve o texto claro para o e-mail.
     * Quem chama grava o usuario.
     */
    public String issue(AppUser user, Duration ttl) {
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
        var user = appUserRepository.findActiveByEmail(address, StatusEnum.DELETED).orElse(null);
        OffsetDateTime sentAt = user == null ? null : user.getAccessTokenSentAt();
        if (user == null || (sentAt != null && sentAt.plus(AccessTokenSupport.RESEND_COOLDOWN).isAfter(now()))) {
            // Mesmo custo de gerar um codigo: o tempo de resposta nao conta se o e-mail tem conta.
            passwordEncoder.encode(AccessTokenSupport.generateCode());
            return;
        }
        String code = issue(user, AccessTokenSupport.RESET_TTL);
        appUserRepository.save(user);
        accountAccessMailer.sendPasswordReset(user.getEmail(), code, AccessTokenSupport.RESET_TTL);
    }

    /**
     * Confere e-mail + codigo e devolve o usuario. Codigo errado, vencido, ja usado ou e-mail sem conta dao o
     * mesmo erro; passou do limite de tentativas, so um codigo novo resolve.
     */
    public AppUser verify(String email, String code) {
        throttle(checkLimiter);
        String digits = AccessTokenSupport.normalizeCode(code);
        AppUser user = appUserRepository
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

    private boolean hasPendingCode(AppUser user) {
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
