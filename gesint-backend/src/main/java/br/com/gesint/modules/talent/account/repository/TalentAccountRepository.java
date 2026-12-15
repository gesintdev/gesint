package br.com.gesint.modules.talent.account.repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import br.com.gesint.modules.talent.account.dto.TalentIdentity;
import br.com.gesint.modules.talent.account.dto.TalentIdentityLink;

/**
 * Conta unica do candidato no schema de plataforma {@code talent}. Tabelas sempre qualificadas: a conexao
 * pode estar com o search_path de qualquer empresa. Todo valor vai por parametro.
 */
@Repository
public class TalentAccountRepository {

    private final NamedParameterJdbcTemplate jdbc;

    public TalentAccountRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Cria ou atualiza a identidade pela conta Google (sub); e-mail e nome seguem o que o Google confirmou. */
    public TalentIdentity upsertIdentity(String googleSub, String email, String fullName) {
        return jdbc.queryForObject(
                """
                INSERT INTO talent.candidate_identity (google_sub, email, full_name, last_login_at)
                VALUES (:sub, :email, :name, now())
                ON CONFLICT (google_sub) DO UPDATE SET
                    email = EXCLUDED.email,
                    full_name = EXCLUDED.full_name,
                    last_login_at = now()
                RETURNING id, email, full_name, status
                """,
                new MapSqlParameterSource().addValue("sub", googleSub).addValue("email", email).addValue("name", fullName),
                (rs, rowNum) -> new TalentIdentity(
                        rs.getObject("id", UUID.class), rs.getString("email"), rs.getString("full_name"), rs.getString("status")));
    }

    public Optional<TalentIdentity> findIdentity(UUID id) {
        return jdbc.query(
                        "SELECT id, email, full_name, status FROM talent.candidate_identity WHERE id = :id",
                        new MapSqlParameterSource("id", id),
                        (rs, rowNum) -> new TalentIdentity(
                                rs.getObject("id", UUID.class),
                                rs.getString("email"),
                                rs.getString("full_name"),
                                rs.getString("status")))
                .stream()
                .findFirst();
    }

    public UUID createSession(UUID identityId, Instant expiresAt) {
        return jdbc.queryForObject(
                "INSERT INTO talent.candidate_session (identity_id, expires_at) VALUES (:identityId, :expiresAt) RETURNING id",
                new MapSqlParameterSource()
                        .addValue("identityId", identityId)
                        .addValue("expiresAt", Timestamp.from(expiresAt)),
                UUID.class);
    }

    public boolean isSessionActive(UUID sessionId, UUID identityId) {
        Boolean active = jdbc.queryForObject(
                """
                SELECT EXISTS (
                    SELECT 1 FROM talent.candidate_session
                    WHERE id = :sessionId AND identity_id = :identityId AND revoked_at IS NULL AND expires_at > now()
                )
                """,
                new MapSqlParameterSource().addValue("sessionId", sessionId).addValue("identityId", identityId),
                Boolean.class);
        return Boolean.TRUE.equals(active);
    }

    public void revokeSession(UUID sessionId, UUID identityId) {
        jdbc.update(
                "UPDATE talent.candidate_session SET revoked_at = now()"
                        + " WHERE id = :sessionId AND identity_id = :identityId AND revoked_at IS NULL",
                new MapSqlParameterSource().addValue("sessionId", sessionId).addValue("identityId", identityId));
    }

    public void link(UUID identityId, UUID clientId, String tenantSlug, UUID candidateId) {
        jdbc.update(
                """
                INSERT INTO talent.candidate_identity_link (identity_id, client_id, tenant_slug, candidate_id)
                VALUES (:identityId, :clientId, :tenantSlug, :candidateId)
                ON CONFLICT (identity_id, client_id, candidate_id) DO NOTHING
                """,
                new MapSqlParameterSource()
                        .addValue("identityId", identityId)
                        .addValue("clientId", clientId)
                        .addValue("tenantSlug", tenantSlug)
                        .addValue("candidateId", candidateId));
    }

    public List<TalentIdentityLink> findLinks(UUID identityId) {
        return jdbc.query(
                "SELECT client_id, tenant_slug, candidate_id FROM talent.candidate_identity_link"
                        + " WHERE identity_id = :identityId ORDER BY linked_at",
                new MapSqlParameterSource("identityId", identityId),
                (rs, rowNum) -> new TalentIdentityLink(
                        rs.getObject("client_id", UUID.class),
                        rs.getString("tenant_slug"),
                        rs.getObject("candidate_id", UUID.class)));
    }
}
