package br.com.gesint.core.tenant;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class JdbcAdminClientLookup implements AdminClientLookup {

    private static final Logger log = LoggerFactory.getLogger(JdbcAdminClientLookup.class);

    /**
     * Colunas de bloqueio/inativacao vem da view {@code admin.client_access_state}, criada pela V7 do
     * Admin. O Client sobe antes do Admin no deploy: enquanto a view nao existir, a consulta usa
     * {@code false} nas duas colunas e o acesso segue como antes.
     */
    private static final String ACCESS_STATE_COLUMNS =
            ", COALESCE(acc.blocked, false) AS access_blocked, COALESCE(acc.inactive, false) AS inactive";

    private static final String NO_ACCESS_STATE_COLUMNS = ", false AS access_blocked, false AS inactive";

    private static final String ACCESS_STATE_JOIN =
            " LEFT JOIN admin.client_access_state acc ON acc.client_id = c.id ";

    private static final long ACCESS_STATE_RECHECK_MILLIS = 60_000L;

    private static final String BASE_SELECT =
            """
            SELECT c.id, c.slug, c.name,
                   e.database_schema, e.provisioning_status,
                   sub.billing_status
                   /*ACCESS_COLUMNS*/
            FROM admin.client c
            INNER JOIN admin.client_environment_config e
                ON e.client_id = c.id
               AND e.status <> 'DELETED'
            LEFT JOIN LATERAL (
                SELECT s.billing_status
                FROM admin.client_subscription s
                WHERE s.client_id = c.id
                  AND s.status <> 'DELETED'
                ORDER BY
                    CASE WHEN s.billing_status = 'ACTIVE' THEN 0 ELSE 1 END,
                    s.created_at DESC
                LIMIT 1
            ) sub ON TRUE
            /*ACCESS_JOIN*/
            WHERE c.status <> 'DELETED'
            """;

    private final JdbcTemplate jdbcTemplate;
    private volatile boolean accessStateAvailable;
    private volatile long accessStateCheckedAt;

    public JdbcAdminClientLookup(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public Optional<TenantContext> findBySlug(String slug) {
        return findOne(baseSelect() + " AND c.slug = ?", slug);
    }

    @Override
    public Optional<TenantContext> findByClientId(UUID clientId) {
        if (clientId == null) {
            return Optional.empty();
        }
        try {
            return jdbcTemplate.query(
                    baseSelect() + " AND c.id = ?",
                    rs -> rs.next() ? Optional.of(mapRow(rs)) : Optional.empty(),
                    clientId);
        } catch (DataAccessException ex) {
            log.warn("admin.client lookup by id failed: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    @Override
    public Optional<TenantContext> findByCompanyCode(String companyCode) {
        return findOne(baseSelect() + " AND c.company_code = ?", normalizeCompanyCode(companyCode));
    }

    @Override
    public Optional<TenantContext> findBySubdomain(String subdomain) {
        return findOne(baseSelect() + " AND e.subdomain = ?", subdomain);
    }

    @Override
    public Optional<String> findSubdomainByClientId(UUID clientId) {
        if (clientId == null) {
            return Optional.empty();
        }
        try {
            return jdbcTemplate.query(
                    """
                    SELECT e.subdomain
                    FROM admin.client_environment_config e
                    WHERE e.client_id = ?
                      AND e.status <> 'DELETED'
                    """,
                    rs -> rs.next() ? Optional.ofNullable(rs.getString("subdomain")) : Optional.empty(),
                    clientId);
        } catch (DataAccessException ex) {
            log.warn("admin.client subdomain lookup failed: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    @Override
    public Optional<TenantContext> findByCustomDomain(String customDomain) {
        return findOne(baseSelect() + " AND e.custom_domain = ?", customDomain);
    }

    @Override
    public List<TenantContext> findAllReadyTenants() {
        try {
            // Cliente bloqueado ou inativo nao recebe rotina agendada (notificacao, alerta, SLA).
            return jdbcTemplate
                    .query(
                            baseSelect() + " AND e.provisioning_status = 'READY' ORDER BY c.slug",
                            (rs, rowNum) -> mapRow(rs))
                    .stream()
                    .filter(tenant -> !tenant.accessBlocked() && !tenant.inactive())
                    .toList();
        } catch (DataAccessException ex) {
            log.warn("admin.client list ready tenants failed: {}", ex.getMessage());
            return List.of();
        }
    }

    @Override
    public Optional<String> findCompanyCodeByClientId(UUID clientId) {
        if (clientId == null) {
            return Optional.empty();
        }
        try {
            return jdbcTemplate.query(
                    """
                    SELECT c.company_code
                    FROM admin.client c
                    WHERE c.id = ?
                      AND c.status <> 'DELETED'
                    """,
                    rs -> rs.next() ? Optional.ofNullable(rs.getString("company_code")) : Optional.empty(),
                    clientId);
        } catch (DataAccessException ex) {
            log.warn("admin.client company code lookup failed: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    private String baseSelect() {
        boolean withAccessState = isAccessStateAvailable();
        return BASE_SELECT
                .replace("/*ACCESS_COLUMNS*/", withAccessState ? ACCESS_STATE_COLUMNS : NO_ACCESS_STATE_COLUMNS)
                .replace("/*ACCESS_JOIN*/", withAccessState ? ACCESS_STATE_JOIN : "");
    }

    /** A view so passa a existir depois da V7 do Admin; uma vez vista, fica valendo. */
    private boolean isAccessStateAvailable() {
        if (accessStateAvailable) {
            return true;
        }
        long now = System.currentTimeMillis();
        if (accessStateCheckedAt != 0 && now - accessStateCheckedAt < ACCESS_STATE_RECHECK_MILLIS) {
            return false;
        }
        accessStateCheckedAt = now;
        try {
            Boolean exists = jdbcTemplate.queryForObject(
                    "SELECT to_regclass('admin.client_access_state') IS NOT NULL", Boolean.class);
            accessStateAvailable = Boolean.TRUE.equals(exists);
        } catch (DataAccessException ex) {
            log.warn("admin.client_access_state check failed: {}", ex.getMessage());
        }
        if (!accessStateAvailable) {
            log.warn("admin.client_access_state ainda nao existe: bloqueio e inativacao de cliente sem efeito ate o Admin migrar.");
        }
        return accessStateAvailable;
    }

    private String normalizeCompanyCode(String companyCode) {
        return companyCode == null ? "" : companyCode.replaceAll("\\D", "");
    }

    private Optional<TenantContext> findOne(String sql, String parameter) {
        try {
            return jdbcTemplate.query(sql, rs -> rs.next() ? Optional.of(mapRow(rs)) : Optional.empty(), parameter);
        } catch (DataAccessException ex) {
            log.warn("admin.client lookup failed: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    private TenantContext mapRow(ResultSet rs) throws SQLException {
        UUID clientId = rs.getObject("id", UUID.class);
        String slug = rs.getString("slug");
        String schema = rs.getString("database_schema");
        if (schema == null || schema.isBlank()) {
            schema = "public";
        }
        return new TenantContext(
                clientId,
                slug,
                schema,
                rs.getString("name"),
                TenantProvisioningStatus.fromDatabase(rs.getString("provisioning_status")),
                rs.getString("billing_status"),
                rs.getBoolean("access_blocked"),
                rs.getBoolean("inactive"));
    }
}
