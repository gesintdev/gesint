package br.com.gesint.modules.talent.account.repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import br.com.gesint.modules.talent.account.dto.TalentEmailCode;
import br.com.gesint.modules.talent.account.dto.TalentHandoffIdentity;
import br.com.gesint.modules.talent.account.dto.TalentIdentity;
import br.com.gesint.modules.talent.account.dto.TalentIdentityLink;
import br.com.gesint.modules.talent.account.dto.TalentPasswordLogin;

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

    private static final RowMapper<TalentIdentity> IDENTITY = (rs, rowNum) ->
            new TalentIdentity(
                    rs.getObject("id", UUID.class), rs.getString("email"), rs.getString("full_name"), rs.getString("status"));

    /**
     * Login pelo Google: entra na conta dessa conta Google (sub) ou, na primeira vez, na conta com o mesmo e-mail
     * (o Google verificou o e-mail, entao e a mesma pessoa). Sem nenhuma das duas, cria a conta.
     */
    public TalentIdentity upsertIdentity(String googleSub, String email, String fullName) {
        MapSqlParameterSource params =
                new MapSqlParameterSource().addValue("sub", googleSub).addValue("email", email).addValue("name", fullName);
        Optional<TalentIdentity> bySub = jdbc.query(
                        """
                        UPDATE talent.candidate_identity SET email = :email, full_name = :name, last_login_at = now()
                        WHERE google_sub = :sub
                        RETURNING id, email, full_name, status
                        """,
                        params,
                        IDENTITY)
                .stream()
                .findFirst();
        if (bySub.isPresent()) {
            return bySub.get();
        }
        Optional<TalentIdentity> byEmail = jdbc.query(
                        """
                        UPDATE talent.candidate_identity SET google_sub = :sub, last_login_at = now()
                        WHERE lower(email) = lower(:email) AND google_sub IS NULL
                        RETURNING id, email, full_name, status
                        """,
                        params,
                        IDENTITY)
                .stream()
                .findFirst();
        if (byEmail.isPresent()) {
            return byEmail.get();
        }
        return jdbc.queryForObject(
                """
                INSERT INTO talent.candidate_identity (google_sub, email, full_name, email_verified_at, last_login_at)
                VALUES (:sub, :email, :name, now(), now())
                RETURNING id, email, full_name, status
                """,
                params,
                IDENTITY);
    }

    /** Conta criada por e-mail e senha, depois de o codigo enviado ao e-mail ser confirmado. */
    public Optional<TalentIdentity> createPasswordIdentity(String email, String fullName, String passwordHash) {
        return jdbc.query(
                        """
                        INSERT INTO talent.candidate_identity
                            (email, full_name, password_hash, email_verified_at, last_login_at)
                        VALUES (:email, :name, :hash, now(), now())
                        ON CONFLICT DO NOTHING
                        RETURNING id, email, full_name, status
                        """,
                        new MapSqlParameterSource()
                                .addValue("email", email)
                                .addValue("name", fullName)
                                .addValue("hash", passwordHash),
                        IDENTITY)
                .stream()
                .findFirst();
    }

    public boolean emailExists(String email) {
        Boolean exists = jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM talent.candidate_identity WHERE lower(email) = lower(:email))",
                new MapSqlParameterSource("email", email),
                Boolean.class);
        return Boolean.TRUE.equals(exists);
    }

    /** Conta e hash da senha para o login por e-mail; conta so do Google vem com hash nulo. */
    public Optional<TalentPasswordLogin> findPasswordLogin(String email) {
        return jdbc.query(
                        """
                        SELECT id, email, full_name, status, password_hash FROM talent.candidate_identity
                        WHERE lower(email) = lower(:email)
                        """,
                        new MapSqlParameterSource("email", email),
                        (rs, rowNum) -> new TalentPasswordLogin(IDENTITY.mapRow(rs, rowNum), rs.getString("password_hash")))
                .stream()
                .findFirst();
    }

    public void touchLogin(UUID identityId) {
        jdbc.update(
                "UPDATE talent.candidate_identity SET last_login_at = now() WHERE id = :id",
                new MapSqlParameterSource("id", identityId));
    }

    /** Troca a senha e encerra todas as sessoes abertas da conta. */
    public void updatePassword(UUID identityId, String passwordHash) {
        MapSqlParameterSource params =
                new MapSqlParameterSource().addValue("id", identityId).addValue("hash", passwordHash);
        jdbc.update("UPDATE talent.candidate_identity SET password_hash = :hash WHERE id = :id", params);
        jdbc.update(
                "UPDATE talent.candidate_session SET revoked_at = now() WHERE identity_id = :id AND revoked_at IS NULL",
                params);
    }

    public Optional<TalentEmailCode> findEmailCode(String purpose, String email) {
        return jdbc.query(
                        """
                        SELECT id, email, full_name, password_hash, code_hash, attempts, send_count, last_sent_at,
                               created_at, expires_at
                        FROM talent.candidate_email_code
                        WHERE purpose = :purpose AND lower(email) = lower(:email)
                        """,
                        new MapSqlParameterSource().addValue("purpose", purpose).addValue("email", email),
                        (rs, rowNum) -> new TalentEmailCode(
                                rs.getObject("id", UUID.class),
                                rs.getString("email"),
                                rs.getString("full_name"),
                                rs.getString("password_hash"),
                                rs.getString("code_hash"),
                                rs.getInt("attempts"),
                                rs.getInt("send_count"),
                                rs.getTimestamp("last_sent_at").toInstant(),
                                rs.getTimestamp("created_at").toInstant(),
                                rs.getTimestamp("expires_at").toInstant()))
                .stream()
                .findFirst();
    }

    /**
     * Grava um codigo novo (zera as tentativas). Conta os envios da ultima hora para limitar reenvios; depois de
     * uma hora a contagem recomeca.
     */
    public void saveEmailCode(
            String purpose, String email, String fullName, String passwordHash, String codeHash, Instant expiresAt) {
        jdbc.update(
                """
                INSERT INTO talent.candidate_email_code
                    (purpose, email, full_name, password_hash, code_hash, expires_at)
                VALUES (:purpose, :email, :name, :password, :code, :expiresAt)
                ON CONFLICT (purpose, lower(email)) DO UPDATE SET
                    email = EXCLUDED.email,
                    full_name = EXCLUDED.full_name,
                    password_hash = EXCLUDED.password_hash,
                    code_hash = EXCLUDED.code_hash,
                    attempts = 0,
                    send_count = CASE WHEN candidate_email_code.created_at < now() - interval '1 hour' THEN 1
                                      ELSE candidate_email_code.send_count + 1 END,
                    created_at = CASE WHEN candidate_email_code.created_at < now() - interval '1 hour' THEN now()
                                      ELSE candidate_email_code.created_at END,
                    last_sent_at = now(),
                    expires_at = EXCLUDED.expires_at
                """,
                new MapSqlParameterSource()
                        .addValue("purpose", purpose)
                        .addValue("email", email)
                        .addValue("name", fullName)
                        .addValue("password", passwordHash)
                        .addValue("code", codeHash)
                        .addValue("expiresAt", Timestamp.from(expiresAt)));
        jdbc.update(
                "DELETE FROM talent.candidate_email_code WHERE expires_at < now() - interval '1 day'",
                new MapSqlParameterSource());
    }

    /** Conta mais uma tentativa antes de conferir o codigo (tentativas em paralelo tambem contam). */
    public int registerCodeAttempt(UUID codeId) {
        Integer attempts = jdbc.queryForObject(
                "UPDATE talent.candidate_email_code SET attempts = attempts + 1 WHERE id = :id RETURNING attempts",
                new MapSqlParameterSource("id", codeId),
                Integer.class);
        return attempts == null ? Integer.MAX_VALUE : attempts;
    }

    public void deleteEmailCode(UUID codeId) {
        jdbc.update("DELETE FROM talent.candidate_email_code WHERE id = :id", new MapSqlParameterSource("id", codeId));
    }

    public Optional<TalentIdentity> findIdentity(UUID id) {
        return jdbc.query(
                        "SELECT id, email, full_name, status FROM talent.candidate_identity WHERE id = :id",
                        new MapSqlParameterSource("id", id),
                        IDENTITY)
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

    /** Codigo de uso unico para levar o login ao portal de uma empresa. So o hash fica gravado. */
    public void createHandoff(
            String codeHash, UUID identityId, UUID clientId, String tenantSlug, String tenantSchema, Instant expiresAt) {
        jdbc.update(
                """
                INSERT INTO talent.candidate_login_handoff
                    (code_hash, identity_id, client_id, tenant_slug, tenant_schema, expires_at)
                VALUES (:hash, :identityId, :clientId, :tenantSlug, :tenantSchema, :expiresAt)
                """,
                new MapSqlParameterSource()
                        .addValue("hash", codeHash)
                        .addValue("identityId", identityId)
                        .addValue("clientId", clientId)
                        .addValue("tenantSlug", tenantSlug)
                        .addValue("tenantSchema", tenantSchema)
                        .addValue("expiresAt", Timestamp.from(expiresAt)));
        // Limpeza oportunista: codigos vencidos ha mais de um dia nao servem nem para auditoria.
        jdbc.update(
                "DELETE FROM talent.candidate_login_handoff WHERE expires_at < now() - interval '1 day'",
                new MapSqlParameterSource());
    }

    /**
     * Gasta o codigo numa operacao so (nao pode ser usado duas vezes, nem em paralelo) e devolve a identidade, se
     * o codigo existe, nao venceu, nao foi usado e foi emitido para esta empresa.
     */
    public Optional<TalentHandoffIdentity> consumeHandoff(String codeHash, UUID clientId, String tenantSchema) {
        return jdbc.query(
                        """
                        WITH used AS (
                            UPDATE talent.candidate_login_handoff SET used_at = now()
                            WHERE code_hash = :hash AND used_at IS NULL AND expires_at > now()
                            RETURNING identity_id, client_id, tenant_schema
                        )
                        SELECT i.id, i.email, i.full_name, i.google_sub
                        FROM used u
                        JOIN talent.candidate_identity i ON i.id = u.identity_id
                        WHERE u.client_id = :clientId AND u.tenant_schema = :tenantSchema AND i.status = 'ACTIVE'
                        """,
                        new MapSqlParameterSource()
                                .addValue("hash", codeHash)
                                .addValue("clientId", clientId)
                                .addValue("tenantSchema", tenantSchema),
                        (rs, rowNum) -> new TalentHandoffIdentity(
                                rs.getObject("id", UUID.class),
                                rs.getString("email"),
                                rs.getString("full_name"),
                                rs.getString("google_sub")))
                .stream()
                .findFirst();
    }
}
