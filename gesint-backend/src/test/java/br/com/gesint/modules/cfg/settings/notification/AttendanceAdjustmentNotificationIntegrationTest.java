package br.com.gesint.modules.cfg.settings.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import br.com.gesint.modules.cfg.settings.notification.dto.SystemNotificationResponseDto;
import br.com.gesint.modules.cfg.settings.notification.service.SystemNotificationService;
import br.com.gesint.support.AbstractIntegrationTest;

/**
 * Pedido de ajuste de ponto feito pelo Portal do Colaborador: vira notificacao na hora, na filial do
 * colaborador, e so quem tem "Solicitacoes de ajuste" ({@code attendancerequest:read}) a enxerga.
 */
class AttendanceAdjustmentNotificationIntegrationTest extends AbstractIntegrationTest {

    private static final String SUBMISSIONS = "/api/v1/attendance-records/submissions";
    private static final LocalDate BIRTH_DATE = LocalDate.of(1971, 9, 14);

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private SystemNotificationService notificationService;

    private String accessCode;
    private UUID companyId;
    private UUID requestId;

    @BeforeEach
    void requestAdjustmentFromThePortal() throws Exception {
        ThreadLocalRandom random = ThreadLocalRandom.current();
        companyId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO company (id, legal_name, cnpj, code) VALUES (?, 'Filial Notificação', ?, ?)",
                companyId,
                String.valueOf(random.nextLong(10_000_000_000_000L, 99_999_999_999_999L)),
                random.nextInt(500_000_000, 2_000_000_000));
        accessCode = String.valueOf(random.nextLong(100_000_000L, 999_999_999L));
        jdbcTemplate.update(
                """
                INSERT INTO collaborator (id, code, status, full_name, cpf, birth_date, access_code, company_id)
                VALUES (?, ?, 'ACTIVE', 'Ana Pereira', ?, ?, ?, ?)
                """,
                UUID.randomUUID(),
                random.nextInt(500_000_000, 2_000_000_000),
                String.valueOf(random.nextLong(10_000_000_000L, 99_999_999_999L)),
                BIRTH_DATE,
                accessCode,
                companyId);

        String token = jsonField(
                postJson(
                                "/api/v1/public/collaborator-portal/auth/first-access",
                                """
                                {"collaboratorCode":"%s","birthDate":"%s","pin":"482913","deviceLabel":"Teste"}
                                """
                                        .formatted(accessCode, BIRTH_DATE),
                                null)
                        .body(),
                "accessToken");
        var submission = postJson(
                SUBMISSIONS,
                """
                {"requestType":"TIME_ADJUSTMENT","requestDate":"%s","manualPunchTime":"17:48",
                 "details":"Esqueci a saída","clientRequestId":"%s","submittedAt":"%s"}
                """
                        .formatted(LocalDate.now().minusDays(1), UUID.randomUUID(), OffsetDateTime.now()),
                token);
        assertThat(submission.statusCode()).isEqualTo(201);
        requestId = UUID.fromString(jsonField(submission.body(), "id"));
    }

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void portalRequestLandsInTheCollaboratorsBranchWithANotificationRightAway() {
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT company_id FROM attendance_request WHERE id = ?", UUID.class, requestId))
                .as("without an active branch the request takes the collaborator's branch")
                .isEqualTo(companyId);

        // Criada no envio, sem esperar a rodada agendada nem alguem abrir o sino.
        List<String> notifications = jdbcTemplate.queryForList(
                """
                SELECT message FROM system_notification
                WHERE reference_id = ? AND notification_type = 'ATTENDANCE_ADJUSTMENT_REQUEST'
                  AND recipient_user_id IS NULL AND company_id = ? AND status <> 'DELETED'
                """,
                String.class,
                requestId,
                companyId);
        assertThat(notifications).singleElement().asString().contains("Ana Pereira");
    }

    @Test
    void onlyAdjustmentReviewersSeeTheNotification() {
        assertThat(bellOf("notification:read", "attendancerequest:read")).contains(requestId);
        // Admin global: o filtro do JWT expande o * com todas as authorities; aqui basta o * com o sino.
        assertThat(bellOf("*", "notification:read")).contains(requestId);

        assertThat(bellOf("notification:read", "leave:read")).doesNotContain(requestId);
        assertThat(bellOf("notification:read", "collaborator:read", "admission:read")).doesNotContain(requestId);
        assertThat(bellOf("notification:read", "jobvacancyapplication:read")).doesNotContain(requestId);
        assertThat(bellOf("notification:read", "attendance:read"))
                .as("seeing the timesheet is not reviewing adjustment requests")
                .doesNotContain(requestId);
        assertThat(bellOf("notification:read")).doesNotContain(requestId);
    }

    @Test
    void markingAsReadFollowsTheSameRule() {
        UUID notificationId = notificationIdOf(requestId);

        authenticate("notification:read", "notification:write", "leave:read");
        assertThatThrownBy(() -> notificationService.markAsRead(notificationId))
                .hasMessageContaining("Notificacao nao encontrada");

        authenticate("notification:read", "notification:write", "attendancerequest:read");
        assertThat(notificationService.markAsRead(notificationId).getReadAt()).isNotNull();
    }

    private List<UUID> bellOf(String... authorities) {
        authenticate(authorities);
        return notificationService.getSummary().getNotifications().stream()
                .map(SystemNotificationResponseDto::getReferenceId)
                .toList();
    }

    private UUID notificationIdOf(UUID referenceId) {
        return jdbcTemplate.queryForObject(
                """
                SELECT id FROM system_notification
                WHERE reference_id = ? AND notification_type = 'ATTENDANCE_ADJUSTMENT_REQUEST' AND status <> 'DELETED'
                """,
                UUID.class,
                referenceId);
    }

    private static void authenticate(String... authorities) {
        // Usuario de RH sem colaborador vinculado: a caixa pessoal fica vazia, so a do RH conta.
        var authentication = new UsernamePasswordAuthenticationToken(
                "hr-test",
                null,
                Arrays.stream(authorities).map(SimpleGrantedAuthority::new).toList());
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }
}
