package br.com.gesint.modules.collaboratorportal.controller;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.util.FileSystemUtils;

import br.com.gesint.modules.storage.config.StorageProperties;
import br.com.gesint.support.AbstractIntegrationTest;

/**
 * Fluxo HTTP do Portal do Colaborador: primeiro acesso, login, renovacao com rotacao, reuso de refresh,
 * troca de PIN, aparelhos e isolamento do token do portal em relacao ao ERP.
 */
class CollaboratorPortalIntegrationTest extends AbstractIntegrationTest {

    private static final String PUBLIC = "/api/v1/public/collaborator-portal";
    private static final String PORTAL = "/api/v1/collaborator-portal";
    private static final String ATTENDANCE = "/api/v1/attendance-records";
    private static final LocalDate BIRTH_DATE = LocalDate.of(1958, 3, 7);

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private StorageProperties storageProperties;

    private String accessCode;
    private String cpf;
    private UUID collaboratorId;

    @BeforeEach
    void createCollaborator() {
        ThreadLocalRandom random = ThreadLocalRandom.current();
        accessCode = String.valueOf(random.nextLong(100_000_000L, 999_999_999L));
        cpf = String.valueOf(random.nextLong(10_000_000_000L, 99_999_999_999L));
        String maskedCpf = cpf.substring(0, 3) + "." + cpf.substring(3, 6) + "." + cpf.substring(6, 9) + "-"
                + cpf.substring(9);
        collaboratorId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO collaborator (id, code, status, full_name, cpf, birth_date, access_code)
                VALUES (?, ?, 'ACTIVE', 'José da Silva', ?, ?, ?)
                """,
                collaboratorId,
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

    @Test
    void sharedAttendanceRoutesResolveTheTokenCollaborator() throws Exception {
        String token = jsonField(
                postJson(PUBLIC + "/auth/first-access", firstAccessBody("482913"), null).body(), "accessToken");

        var context = get(ATTENDANCE + "/mobile/context", token);
        assertThat(context.statusCode()).isEqualTo(200);
        assertThat(jsonField(context.body(), "collaboratorId")).isEqualTo(collaboratorId.toString());

        var submission = postJson(ATTENDANCE + "/submissions", adjustmentBody(), token);
        assertThat(submission.statusCode()).isEqualTo(201);
        assertThat(jsonField(submission.body(), "collaboratorId")).isEqualTo(collaboratorId.toString());
        assertThat(jsonField(submission.body(), "requestStatus")).isEqualTo("PENDING");

        var mine = get(ATTENDANCE + "/mobile/submissions", token);
        assertThat(mine.statusCode()).isEqualTo(200);
        assertThat(mine.body()).contains(jsonField(submission.body(), "id"));
    }

    @Test
    void anotherCollaboratorDoesNotSeeTheRequestOrTheDocuments() throws Exception {
        String owner = jsonField(
                postJson(PUBLIC + "/auth/first-access", firstAccessBody("482913"), null).body(), "accessToken");
        String requestId = jsonField(postJson(ATTENDANCE + "/submissions", adjustmentBody(), owner).body(), "id");

        createCollaborator();
        String other = jsonField(
                postJson(PUBLIC + "/auth/first-access", firstAccessBody("905172"), null).body(), "accessToken");

        var othersRequests = get(ATTENDANCE + "/mobile/submissions", other);
        assertThat(othersRequests.statusCode()).isEqualTo(200);
        assertThat(othersRequests.body()).doesNotContain(requestId);
        assertThat(get(PORTAL + "/documents/payslips/" + UUID.randomUUID() + "/pdf", other).statusCode())
                .isEqualTo(404);
        assertThat(get(PORTAL + "/documents/files/" + UUID.randomUUID(), other).statusCode()).isEqualTo(404);
    }

    @Test
    void portalReadsOwnJourneyProfileAndDocuments() throws Exception {
        String token = jsonField(
                postJson(PUBLIC + "/auth/first-access", firstAccessBody("482913"), null).body(), "accessToken");

        var journey = get(PORTAL + "/attendance/journey", token);
        assertThat(journey.statusCode()).isEqualTo(200);
        assertThat(journey.body()).contains("\"holidays\"");

        var profile = get(PORTAL + "/me/profile", token);
        assertThat(profile.statusCode()).isEqualTo(200);
        assertThat(jsonField(profile.body(), "name")).isEqualTo("José da Silva");
        assertThat(jsonField(profile.body(), "cpf")).startsWith("***.").endsWith("-**");
        assertThat(jsonField(profile.body(), "collaboratorCode")).isEqualTo(accessCode);

        assertThat(get(PORTAL + "/attendance/timesheet", token).statusCode())
                .as("without a completed admission the month is empty, not an error")
                .isEqualTo(200);
        assertThat(get(PORTAL + "/attendance/hour-bank", token).statusCode()).isEqualTo(200);

        var documents = get(PORTAL + "/documents", token);
        assertThat(documents.statusCode()).isEqualTo(200);
        assertThat(documents.body()).isEqualTo("[]");

        assertThat(get(PORTAL + "/attendance/hour-bank?from=2026-01-01&to=2026-06-30", token).statusCode())
                .as("periods longer than two months are refused")
                .isEqualTo(400);
    }

    @Test
    void portalTokenDoesNotOpenHrAttendanceRoutes() throws Exception {
        String token = jsonField(
                postJson(PUBLIC + "/auth/first-access", firstAccessBody("482913"), null).body(), "accessToken");

        assertThat(get(ATTENDANCE + "/collaborators/" + collaboratorId + "/history", token).statusCode())
                .isIn(401, 403);
        assertThat(get("/api/v1/timesheets/collaborators/" + collaboratorId, token).statusCode()).isIn(401, 403);
        assertThat(get("/api/v1/payslips", token).statusCode()).isIn(401, 403);
    }

    @Test
    void portalClockSendsTheSelfieWhenTheCompanyRequiresIt() throws Exception {
        String token = jsonField(
                postJson(PUBLIC + "/auth/first-access", firstAccessBody("482913"), null).body(), "accessToken");

        var withoutPhoto = clock(token, null, null);
        assertThat(withoutPhoto.statusCode()).as("photo and location are required by default").isEqualTo(400);
        assertThat(jsonField(withoutPhoto.body(), "code")).isEqualTo("COLLABORATOR_PORTAL_PHOTO_REQUIRED");
        var notAnImage = clock(token, "text/plain", "hello".getBytes(StandardCharsets.UTF_8));
        assertThat(notAnImage.statusCode()).isEqualTo(400);
        assertThat(jsonField(notAnImage.body(), "code")).isEqualTo("COLLABORATOR_PORTAL_PHOTO_INVALID");

        var clocked = clock(token, "image/jpeg", new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x00});
        assertThat(clocked.statusCode()).isEqualTo(201);
        assertThat(jsonField(clocked.body(), "collaboratorId")).isEqualTo(collaboratorId.toString());
        assertThat(jsonField(clocked.body(), "clockIn")).isNotBlank();

        // A selfie do teste nao fica no storage local.
        String objectKey = jdbcTemplate.queryForObject(
                """
                SELECT o.object_key FROM storage_object o
                JOIN attendance_record r ON r.photo_object_id = o.id
                WHERE r.collaborator_id = ?
                """,
                String.class,
                collaboratorId);
        FileSystemUtils.deleteRecursively(Path.of(storageProperties.localBasePath(), objectKey).getParent());
    }

    private HttpResponse<String> clock(String token, String contentType, byte[] photo) throws Exception {
        String boundary = "portal-" + UUID.randomUUID();
        var body = new java.io.ByteArrayOutputStream();
        body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"latitude\"\r\n\r\n-23.5\r\n")
                .getBytes(StandardCharsets.UTF_8));
        body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"longitude\"\r\n\r\n-46.6\r\n")
                .getBytes(StandardCharsets.UTF_8));
        if (photo != null) {
            body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"photo\"; filename=\"selfie.jpg\"\r\n"
                            + "Content-Type: " + contentType + "\r\n\r\n")
                    .getBytes(StandardCharsets.UTF_8));
            body.write(photo);
            body.write("\r\n".getBytes(StandardCharsets.UTF_8));
        }
        body.write(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + PORTAL + "/attendance/clock"))
                .header("Authorization", "Bearer " + token)
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()))
                .build();
        return httpClient.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private static String adjustmentBody() {
        return """
                {"requestType":"TIME_ADJUSTMENT","requestDate":"%s","manualPunchTime":"17:48",
                 "details":"Esqueci de registrar a saída","clientRequestId":"%s","submittedAt":"%s"}
                """
                .formatted(LocalDate.now().minusDays(1), UUID.randomUUID(), OffsetDateTime.now());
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
