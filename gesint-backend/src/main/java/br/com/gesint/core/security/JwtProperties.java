package br.com.gesint.core.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Um construtor so: com mais de um o Spring nao sabe qual usar no bind e a aplicacao nao sobe.
 *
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
}
