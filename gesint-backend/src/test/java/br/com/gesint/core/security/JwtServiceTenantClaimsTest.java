package br.com.gesint.core.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

class JwtServiceTenantClaimsTest {

    private final JwtService jwtService =
            new JwtService(new JwtProperties("test-jwt-secret-only-for-unit-tests-min-32-chars", 8, 15, 7));

    @Test
    void accessTokenCarriesTenantClaims() {
        UUID userId = UUID.randomUUID();
        UUID tenantId = UUID.randomUUID();

        String token = jwtService.generateAccessToken(userId, "admin", List.of("payroll:read"), tenantId, "empresa-a");

        assertThat(jwtService.extractTenantId(token)).contains(tenantId);
        assertThat(jwtService.parseClaims(token).get("tenantSlug", String.class))
                .isEqualTo("empresa-a");
    }

    @Test
    void refreshTokenCarriesTenantClaims() {
        UUID userId = UUID.randomUUID();
        UUID tenantId = UUID.randomUUID();

        String token = jwtService.generateRefreshToken(userId, tenantId, "empresa-a");

        assertThat(jwtService.extractTenantId(token)).contains(tenantId);
        assertThat(jwtService.isRefreshToken(token)).isTrue();
    }

    @Test
    void refreshTokenKeepsTheSessionExpiryItWasGiven() {
        Instant rememberedUntil = Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);

        String token = jwtService.generateRefreshToken(UUID.randomUUID(), null, null, rememberedUntil);

        assertThat(jwtService.parseClaims(token).getExpiration().toInstant()).isEqualTo(rememberedUntil);
    }

    @Test
    void rememberMeDaysDefaultsToSevenWhenNotConfigured() {
        assertThat(new JwtProperties("secret", 8, 15, 0).rememberMeDays()).isEqualTo(7);
    }
}
