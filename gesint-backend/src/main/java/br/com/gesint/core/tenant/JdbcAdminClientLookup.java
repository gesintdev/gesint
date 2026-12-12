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

    private static final String BASE_SELECT =
            """
            SELECT c.id, c.slug, c.name,
                   e.database_schema, e.provisioning_status,
                   sub.billing_status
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
            WHERE c.status <> 'DELETED'
            """;

    private final JdbcTemplate jdbcTemplate;

    public JdbcAdminClientLookup(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public Optional<TenantContext> findBySlug(String slug) {
        return findOne(BASE_SELECT + " AND c.slug = ?", slug);
    }

    @Override
    public Optional<TenantContext> findByClientId(UUID clientId) {
        if (clientId == null) {
            return Optional.empty();
        }
        try {
            return jdbcTemplate.query(
                    BASE_SELECT + " AND c.id = ?",
                    rs -> rs.next() ? Optional.of(mapRow(rs)) : Optional.empty(),
                    clientId);
        } catch (DataAccessException ex) {
            log.warn("admin.client lookup by id failed: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    @Override
    public Optional<TenantContext> findByMobileLoginCode(String mobileLoginCode) {
        return findOne(BASE_SELECT + " AND c.mobile_login_code = ?", normalizeMobileLoginCode(mobileLoginCode));
    }

    @Override
    public Optional<TenantContext> findBySubdomain(String subdomain) {
        return findOne(BASE_SELECT + " AND e.subdomain = ?", subdomain);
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
        return findOne(BASE_SELECT + " AND e.custom_domain = ?", customDomain);
    }

    @Override
    public List<TenantContext> findAllReadyTenants() {
        try {
            return jdbcTemplate.query(
                    BASE_SELECT + " AND e.provisioning_status = 'READY' ORDER BY c.slug",
                    (rs, rowNum) -> mapRow(rs));
        } catch (DataAccessException ex) {
            log.warn("admin.client list ready tenants failed: {}", ex.getMessage());
            return List.of();
        }
    }

    @Override
    public Optional<String> findMobileLoginCodeByClientId(UUID clientId) {
        if (clientId == null) {
            return Optional.empty();
        }
        try {
            return jdbcTemplate.query(
                    """
                    SELECT c.mobile_login_code
                    FROM admin.client c
                    WHERE c.id = ?
                      AND c.status <> 'DELETED'
                    """,
                    rs -> rs.next() ? Optional.ofNullable(rs.getString("mobile_login_code")) : Optional.empty(),
                    clientId);
        } catch (DataAccessException ex) {
            log.warn("admin.client mobile login code lookup failed: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    private String normalizeMobileLoginCode(String mobileLoginCode) {
        return mobileLoginCode == null ? "" : mobileLoginCode.replaceAll("\\D", "");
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
                rs.getString("billing_status"));
    }
}
