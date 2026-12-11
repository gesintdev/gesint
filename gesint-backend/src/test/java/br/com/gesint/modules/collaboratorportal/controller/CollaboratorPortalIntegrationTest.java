package br.com.gesint.modules.collaboratorportal.controller;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import br.com.gesint.support.AbstractIntegrationTest;

/**
 * Fluxo HTTP do Portal do Colaborador: primeiro acesso, login, renovacao com rotacao, reuso de refresh,
 * troca de PIN, aparelhos e isolamento do token do portal em relacao ao ERP.
 */
class CollaboratorPortalIntegrationTest extends AbstractIntegrationTest {

    private static final String PUBLIC = "/api/v1/public/collaborator-portal";
    private static final String PORTAL = "/api/v1/collaborator-portal";
    private static final LocalDate BIRTH_DATE = LocalDate.of(1958, 3, 7);

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String accessCode;
    private String cpf;

    @BeforeEach
    void createCollaborator() {
        ThreadLocalRandom random = ThreadLocalRandom.current();
        accessCode = String.valueOf(random.nextLong(100_000_000L, 999_999_999L));
        cpf = String.valueOf(random.nextLong(10_000_000_000L, 99_999_999_999L));
        String maskedCpf = cpf.substring(0, 3) + "." + cpf.substring(3, 6) + "." + cpf.substring(6, 9) + "-"
                + cpf.substring(9);
        jdbcTemplate.update(
                """
                INSERT INTO collaborator (id, code, status, full_name, cpf, birth_date, access_code)
                VALUES (?, ?, 'ACTIVE', 'José da Silva', ?, ?, ?)
                """,
                UUID.randomUUID(),
                random.nextInt(500_000_000, 2_000_000_000),
                maskedCpf,
                BIRTH_DATE,
                accessCode);
    }

    @Test
    void firstAccessThenLoginRefreshAndLogout() throws Exception {
        var firstAccess = postJson(PUBLIC + "/auth/first-access", firstAccessBody("482913"), null);
        assertThat(firstAccess.statusCode()).isEqualTo(201);
        String firstAccessToken = jsonField(firstAccess.body(), "accessToken");
        assertThat(jsonField(firstAccess.body(), "collaboratorName")).isEqualTo("José da Silva");

        var repeated = postJson(PUBLIC + "/auth/first-access", firstAccessBody("905172"), null);
        assertThat(repeated.statusCode()).isEqualTo(409);
        assertThat(jsonField(repeated.body(), "code")).isEqualTo("COLLABORATOR_PORTAL_ALREADY_ACTIVATED");

        var me = get(PORTAL + "/me", firstAccessToken);
        assertThat(me.statusCode()).isEqualTo(200);
        assertThat(jsonField(me.body(), "name")).isEqualTo("José da Silva");

        var login = postJson(PUBLIC + "/auth/login", loginBody(cpf, "482913"), null);
        assertThat(login.statusCode()).isEqualTo(200);
        String accessToken = jsonField(login.body(), "accessToken");
        String refreshToken = jsonField(login.body(), "refreshToken");

        var sessions = get(PORTAL + "/me/sessions", accessToken);
        assertThat(sessions.statusCode()).isEqualTo(200);
        assertThat(sessions.body()).contains("\"current\":true").contains("Chrome no Android");

        var refreshed = postJson(PUBLIC + "/auth/refresh", refreshBody(refreshToken), null);
        assertThat(refreshed.statusCode()).isEqualTo(200);
        String rotatedAccess = jsonField(refreshed.body(), "accessToken");
        assertThat(jsonField(refreshed.body(), "refreshToken")).isNotEqualTo(refreshToken);

        var reused = postJson(PUBLIC + "/auth/refresh", refreshBody(refreshToken), null);
        assertThat(reused.statusCode()).isEqualTo(401);
        assertThat(get(PORTAL + "/me", rotatedAccess).statusCode())
                .as("reusing an old refresh revokes the whole session")
                .isEqualTo(401);

        assertThat(get(PORTAL + "/me", firstAccessToken).statusCode()).isEqualTo(200);
        assertThat(post(PORTAL + "/auth/logout", firstAccessToken).statusCode()).isEqualTo(204);
        assertThat(get(PORTAL + "/me", firstAccessToken).statusCode()).isEqualTo(401);
    }

    @Test
    void wrongPinAndUnknownCpfGetTheSameAnswer() throws Exception {
        assertThat(postJson(PUBLIC + "/auth/first-access", firstAccessBody("482913"), null).statusCode())
                .isEqualTo(201);

        var wrongPin = postJson(PUBLIC + "/auth/login", loginBody(cpf, "905172"), null);
        var unknownCpf = postJson(PUBLIC + "/auth/login", loginBody("11144477735", "482913"), null);

        assertThat(wrongPin.statusCode()).isEqualTo(401);
        assertThat(unknownCpf.statusCode()).isEqualTo(401);
        assertThat(jsonField(wrongPin.body(), "message")).isEqualTo(jsonField(unknownCpf.body(), "message"));
    }

    @Test
    void changePinRevokesOtherDevices() throws Exception {
        String phone = jsonField(
                postJson(PUBLIC + "/auth/first-access", firstAccessBody("482913"), null).body(), "accessToken");
        String computer = jsonField(postJson(PUBLIC + "/auth/login", loginBody(cpf, "482913"), null).body(), "accessToken");

        var change = putJson(PORTAL + "/me/pin", "{\"currentPin\":\"482913\",\"newPin\":\"905172\"}", phone);

        assertThat(change.statusCode()).isEqualTo(204);
        assertThat(get(PORTAL + "/me", phone).statusCode()).isEqualTo(200);
        assertThat(get(PORTAL + "/me", computer).statusCode()).isEqualTo(401);
        assertThat(postJson(PUBLIC + "/auth/login", loginBody(cpf, "905172"), null).statusCode()).isEqualTo(200);
    }

    @Test
    void portalTokenDoesNotOpenErpRoutes() throws Exception {
        String token = jsonField(
                postJson(PUBLIC + "/auth/first-access", firstAccessBody("482913"), null).body(), "accessToken");

        var erp = get("/api/v1/collaborators", token);

        assertThat(erp.statusCode()).isIn(401, 403);
    }

    @Test
    void portalRoutesRequireThePortalToken() throws Exception {
        assertThat(get(PORTAL + "/me", null).statusCode()).isIn(401, 403);
    }

    private String firstAccessBody(String pin) {
        return """
                {"collaboratorCode":"%s","birthDate":"%s","pin":"%s","deviceLabel":"Chrome no Android"}
                """
                .formatted(accessCode, BIRTH_DATE, pin);
    }

    private static String loginBody(String cpf, String pin) {
        return "{\"cpf\":\"%s\",\"pin\":\"%s\",\"deviceLabel\":\"Chrome no Android\"}".formatted(cpf, pin);
    }

    private static String refreshBody(String refreshToken) {
        return "{\"refreshToken\":\"%s\"}".formatted(refreshToken);
    }
}
