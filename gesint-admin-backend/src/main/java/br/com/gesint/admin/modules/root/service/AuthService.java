package br.com.gesint.admin.modules.root.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.admin.core.entity.StatusEnum;
import br.com.gesint.admin.core.security.JwtProperties;
import br.com.gesint.admin.core.security.JwtService;
import br.com.gesint.admin.modules.adminuser.entity.AdminUser;
import br.com.gesint.admin.modules.adminuser.repository.AdminUserRepository;
import br.com.gesint.admin.modules.integration.repository.PublicPermissionRepository;
import br.com.gesint.admin.modules.root.dto.ForgotPasswordRequestDto;
import br.com.gesint.admin.modules.root.dto.LoginRequestDto;
import br.com.gesint.admin.modules.root.dto.PasswordSetupRequestDto;
import br.com.gesint.admin.modules.root.dto.PasswordSetupValidateRequestDto;
import br.com.gesint.admin.modules.root.dto.PasswordSetupValidateResponseDto;
import br.com.gesint.admin.modules.root.dto.RefreshTokenRequestDto;
import br.com.gesint.admin.modules.root.dto.TokenResponseDto;
import br.com.gesint.admin.modules.root.entity.AdminRefreshToken;
import br.com.gesint.admin.modules.root.entity.AdminRefreshTokenBlacklist;
import br.com.gesint.admin.modules.root.exception.AuthException;
import br.com.gesint.admin.modules.root.repository.AdminRefreshTokenBlacklistRepository;
import br.com.gesint.admin.modules.root.repository.AdminRefreshTokenRepository;
import br.com.gesint.admin.modules.root.security.LoginThrottle;

@Service
public class AuthService implements IAuthService {

    /** Chave do limite de login: o Admin tem um so conjunto de usuarios. */
    private static final String ADMIN_SCOPE = "admin";

    private static final String PLATFORM_ADMIN_PERMISSION = "platform:admin";
    private static final int REFRESH_REPLAY_GRACE_SECONDS = 10;

    private final AdminUserRepository adminUserRepository;
    private final AdminRefreshTokenRepository refreshTokenRepository;
    private final AdminRefreshTokenBlacklistRepository blacklistRepository;
    private final PublicPermissionRepository permissionRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;
    private final PasswordAccessCodeService passwordAccessCodeService;
    private final LoginThrottle loginThrottle;

    public AuthService(
            AdminUserRepository adminUserRepository,
            AdminRefreshTokenRepository refreshTokenRepository,
            AdminRefreshTokenBlacklistRepository blacklistRepository,
            PublicPermissionRepository permissionRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            JwtProperties jwtProperties,
            PasswordAccessCodeService passwordAccessCodeService,
            LoginThrottle loginThrottle) {
        this.adminUserRepository = adminUserRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.blacklistRepository = blacklistRepository;
        this.permissionRepository = permissionRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.jwtProperties = jwtProperties;
        this.passwordAccessCodeService = passwordAccessCodeService;
        this.loginThrottle = loginThrottle;
    }

    @Override
    @Transactional
    public TokenResponseDto login(LoginRequestDto request) {
        String login = request.getUsername();
        loginThrottle.assertAllowed(ADMIN_SCOPE, login);
        AdminUser user = adminUserRepository
                .findActiveByUsername(login, StatusEnum.DELETED)
                .orElse(null);

        if (user == null
                || user.getPasswordHash() == null
                || user.getPasswordHash().isBlank()
                || !passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            loginThrottle.recordFailure(ADMIN_SCOPE, login);
            throw new BadCredentialsException("Invalid credentials");
        }
        loginThrottle.recordSuccess(ADMIN_SCOPE, login);

        user.setLastLogin(OffsetDateTime.now());
        adminUserRepository.save(user);

        return buildTokenResponse(user);
    }

    @Override
    @Transactional
    public TokenResponseDto refresh(RefreshTokenRequestDto request) {
        String rawRefresh = request.getRefreshToken();
        if (!jwtService.isRefreshToken(rawRefresh)) {
            throw AuthException.invalidRefresh();
        }

        OffsetDateTime now = OffsetDateTime.now();
        String tokenHash = hashToken(rawRefresh);
        AdminRefreshTokenBlacklist blacklisted = blacklistRepository.findByTokenHash(tokenHash).orElse(null);
        boolean replayGrace = isWithinReplayGrace(blacklisted, now);

        if (blacklisted != null && !replayGrace) {
            throw AuthException.revokedRefresh();
        }

        AdminRefreshToken stored = refreshTokenRepository.findByTokenHash(tokenHash).orElse(null);
        if (stored == null) {
            throw AuthException.invalidRefresh();
        }

        if (stored.isRevoked() && !replayGrace) {
            throw AuthException.revokedRefresh();
        }

        if (stored.getExpiresAt().isBefore(now)) {
            throw AuthException.expiredRefresh();
        }

        UUID userId = jwtService.extractUserId(rawRefresh);
        AdminUser user =
                adminUserRepository.findActiveById(userId, StatusEnum.DELETED).orElseThrow(AuthException::userNotFound);

        // Race de refresh concorrente: token ja rotacionado ha poucos segundos → emite novo par.
        if (stored.isRevoked()) {
            return buildTokenResponse(user);
        }

        stored.setRevoked(true);
        refreshTokenRepository.save(stored);
        blacklistRepository.save(AdminRefreshTokenBlacklist.builder()
                .tokenHash(tokenHash)
                .revokedAt(now)
                .build());

        return buildTokenResponse(user);
    }

    /**
     * Logout apaga o refresh token em vez de só marcar revogado: a janela de tolerância da rotação vale para o
     * token que ficou revogado, e um token de logout não pode renovar a sessão nem por alguns segundos.
     */
    @Override
    @Transactional
    public void logout(RefreshTokenRequestDto request) {
        String rawRefresh = request.getRefreshToken();
        if (!jwtService.isRefreshToken(rawRefresh)) {
            return;
        }
        String tokenHash = hashToken(rawRefresh);
        refreshTokenRepository.findByTokenHash(tokenHash).ifPresent(refreshTokenRepository::delete);
        if (blacklistRepository.findByTokenHash(tokenHash).isEmpty()) {
            blacklistRepository.save(AdminRefreshTokenBlacklist.builder()
                    .tokenHash(tokenHash)
                    .revokedAt(OffsetDateTime.now())
                    .build());
        }
    }

    @Override
    @Transactional(readOnly = true)
    public void assertRefreshSessionActive(RefreshTokenRequestDto request) {
        String rawRefresh = request.getRefreshToken();
        if (!jwtService.isRefreshToken(rawRefresh)) {
            throw AuthException.invalidRefresh();
        }
        OffsetDateTime now = OffsetDateTime.now();
        String tokenHash = hashToken(rawRefresh);
        AdminRefreshTokenBlacklist blacklisted = blacklistRepository.findByTokenHash(tokenHash).orElse(null);
        boolean replayGrace = isWithinReplayGrace(blacklisted, now);
        if (blacklisted != null && !replayGrace) {
            throw AuthException.revokedRefresh();
        }
        // Mesma tolerância do /refresh: token recém-rotacionado ainda vale na janela. Sem a linha (logout), acabou.
        AdminRefreshToken stored =
                refreshTokenRepository.findByTokenHash(tokenHash).orElseThrow(AuthException::revokedRefresh);
        if (stored.isRevoked() && !replayGrace) {
            throw AuthException.revokedRefresh();
        }
        if (stored.getExpiresAt().isBefore(now)) {
            throw AuthException.expiredRefresh();
        }
        UUID userId = jwtService.extractUserId(rawRefresh);
        if (adminUserRepository.findActiveById(userId, StatusEnum.DELETED).isEmpty()) {
            throw AuthException.revokedRefresh();
        }
    }

    @Override
    @Transactional
    public PasswordSetupValidateResponseDto validatePasswordSetupToken(PasswordSetupValidateRequestDto request) {
        AdminUser user = passwordAccessCodeService.verify(request.getEmail(), request.getCode());
        return PasswordSetupValidateResponseDto.builder()
                .valid(true)
                .firstAccessCompleted(user.isFirstAccessCompleted())
                .build();
    }

    @Override
    @Transactional
    public void setupPassword(PasswordSetupRequestDto request) {
        String password = request.getPassword();
        String confirmation = request.getPasswordConfirmation();
        if (password == null || password.length() < 8) {
            throw AuthException.passwordTooShort();
        }
        if (!password.equals(confirmation)) {
            throw AuthException.passwordMismatch();
        }

        AdminUser user = passwordAccessCodeService.verify(request.getEmail(), request.getCode());
        user.setPasswordHash(passwordEncoder.encode(password));
        user.clearAccessCode();
        user.setFirstAccessCompleted(true);
        adminUserRepository.save(user);
    }

    /** Envia o codigo de nova senha. A senha atual continua valendo ate o codigo ser usado. */
    @Override
    @Transactional
    public void forgotPassword(ForgotPasswordRequestDto request) {
        passwordAccessCodeService.requestReset(request.getEmail());
    }

    private boolean isWithinReplayGrace(AdminRefreshTokenBlacklist blacklisted, OffsetDateTime now) {
        if (blacklisted == null) {
            return false;
        }
        return !now.isAfter(blacklisted.getRevokedAt().plusSeconds(REFRESH_REPLAY_GRACE_SECONDS));
    }

    private TokenResponseDto buildTokenResponse(AdminUser user) {
        List<String> permissions = new ArrayList<>();
        permissions.add(PLATFORM_ADMIN_PERMISSION);
        permissionRepository.findAll().forEach(p -> permissions.add(p.getAuthority()));

        String accessToken = jwtService.generateAccessToken(user.getId(), user.getUsername(), permissions);
        String refreshToken = jwtService.generateRefreshToken(user.getId());
        persistRefreshToken(user.getId(), refreshToken);

        return TokenResponseDto.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .expiresInSeconds(jwtProperties.accessTokenMinutes() * 60)
                .username(user.getUsername())
                .email(user.getEmail())
                .build();
    }

    private void persistRefreshToken(UUID userId, String rawToken) {
        refreshTokenRepository.save(AdminRefreshToken.builder()
                .userId(userId)
                .tokenHash(hashToken(rawToken))
                .expiresAt(OffsetDateTime.now().plusDays(jwtProperties.refreshTokenDays()))
                .revoked(false)
                .createdAt(OffsetDateTime.now())
                .build());
    }

    private String hashToken(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }
}
