package br.com.gesint.core.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param rememberMeDays validade da sessao com "Lembrar de mim". Sem ele a sessao termina a
 *     meia-noite (America/Sao_Paulo).
 */
@ConfigurationProperties(prefix = "gesint.security.jwt")
public record JwtProperties(
        String secret, long accessTokenMinutes, long refreshTokenRotationMinutes, long rememberMeDays) {

    public static final long DEFAULT_REMEMBER_ME_DAYS = 7;

    public JwtProperties {
        if (rememberMeDays <= 0) {
            rememberMeDays = DEFAULT_REMEMBER_ME_DAYS;
        }
    }

    public JwtProperties(String secret, long accessTokenMinutes, long refreshTokenRotationMinutes) {
        this(secret, accessTokenMinutes, refreshTokenRotationMinutes, DEFAULT_REMEMBER_ME_DAYS);
    }
}
