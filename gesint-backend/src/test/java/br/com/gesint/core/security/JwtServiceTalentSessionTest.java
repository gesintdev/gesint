package br.com.gesint.core.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

class JwtServiceTalentSessionTest {

    private final JwtService jwtService =
            new JwtService(new JwtProperties("test-jwt-secret-only-for-unit-tests-min-32-chars", 8, 15, 7));

    @Test
    void sessaoDoCandidatoLevaIdentidadeESessao() {
        UUID identityId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();

        String token = jwtService.generateTalentSessionToken(identityId, sessionId, Instant.now().plus(1, ChronoUnit.DAYS));

        var claims = jwtService.parseTalentSession(token).orElseThrow();
        assertThat(claims.getSubject()).isEqualTo(identityId.toString());
        assertThat(claims.get(JwtService.CLAIM_SESSION_ID, String.class)).isEqualTo(sessionId.toString());
    }

    @Test
    void sessaoDoCandidatoNuncaEhAceitaComoAcessoDeEmpresa() {
        String token = jwtService.generateTalentSessionToken(
                UUID.randomUUID(), UUID.randomUUID(), Instant.now().plus(1, ChronoUnit.DAYS));

        // O filtro de JWT so autentica type=access; a sessao do candidato tem outro type.
        assertThat(jwtService.parseClaims(token).get("type", String.class)).isNotEqualTo("access");
        assertThat(jwtService.isCandidateAccessToken(jwtService.parseClaims(token))).isFalse();
    }

    @Test
    void tokenDeEmpresaVencidoOuLixoNaoViramSessaoDoCandidato() {
        String staff = jwtService.generateAccessToken(UUID.randomUUID(), "admin", List.of(), UUID.randomUUID(), "empresa-a");
        String expired = jwtService.generateTalentSessionToken(
                UUID.randomUUID(), UUID.randomUUID(), Instant.now().minus(1, ChronoUnit.MINUTES));

        assertThat(jwtService.parseTalentSession(staff)).isEmpty();
        assertThat(jwtService.parseTalentSession(expired)).isEmpty();
        assertThat(jwtService.parseTalentSession("abc.def.ghi")).isEmpty();
        assertThat(jwtService.parseTalentSession(null)).isEmpty();
    }
}
