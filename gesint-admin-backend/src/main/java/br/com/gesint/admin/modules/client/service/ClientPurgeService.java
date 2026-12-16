package br.com.gesint.admin.modules.client.service;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.AuditorAware;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import br.com.gesint.admin.core.entity.StatusEnum;
import br.com.gesint.admin.modules.adminuser.entity.AdminUser;
import br.com.gesint.admin.modules.adminuser.repository.AdminUserRepository;
import br.com.gesint.admin.modules.client.dto.ClientPurgeRequestDto;
import br.com.gesint.admin.modules.client.entity.Client;
import br.com.gesint.admin.modules.client.entity.TenantDatabaseStrategyEnum;
import br.com.gesint.admin.modules.client.exception.ClientException;
import br.com.gesint.admin.modules.client.repository.ClientRepository;
import br.com.gesint.admin.modules.clientenvironmentconfig.entity.ClientEnvironmentConfig;
import br.com.gesint.admin.modules.clientenvironmentconfig.repository.ClientEnvironmentConfigRepository;

/**
 * Exclusao fisica do cliente, pedida explicitamente pelo negocio. E a excecao a regra "nunca DELETE
 * fisico": apaga o schema do tenant e todas as linhas {@code admin.*} do cliente, numa unica
 * transacao (DDL do PostgreSQL e transacional; se algo falhar, nada e apagado).
 *
 * <p>Ordem: senha do operador e slug digitado, arquivos ({@link TenantFileStoragePurger}), dados do
 * tenant (DROP SCHEMA ou, em dev, limpeza do {@code public}), linhas do Admin.
 *
 * <p>Schema {@code public} so existe em desenvolvimento. Com {@code allow-public-reset} ligado, todas
 * as tabelas de {@code public} sao esvaziadas (menos o historico do Flyway). Na proxima subida, o
 * gesint-backend repopula os dados padrao pelas migrations ({@code PublicSeedRestoreFlywayCallback}).
 */
@Service
public class ClientPurgeService implements IClientPurgeService {

    private static final Logger log = LoggerFactory.getLogger(ClientPurgeService.class);

    private static final Pattern SAFE_SCHEMA = Pattern.compile("^[a-zA-Z_][a-zA-Z0-9_]*$");
    private static final Set<String> RESERVED_SCHEMAS =
            Set.of("admin", "gesint_types", "site", "talent", "information_schema");
    private static final String PUBLIC_SCHEMA = "public";

    private final ClientRepository clientRepository;
    private final ClientEnvironmentConfigRepository environmentConfigRepository;
    private final AdminUserRepository adminUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditorAware<UUID> auditorAware;
    private final TenantFileStoragePurger fileStoragePurger;
    private final JdbcTemplate jdbcTemplate;
    private final boolean allowPublicReset;

    public ClientPurgeService(
            ClientRepository clientRepository,
            ClientEnvironmentConfigRepository environmentConfigRepository,
            AdminUserRepository adminUserRepository,
            PasswordEncoder passwordEncoder,
            AuditorAware<UUID> auditorAware,
            TenantFileStoragePurger fileStoragePurger,
            JdbcTemplate jdbcTemplate,
            @Value("${gesint-admin.client-purge.allow-public-reset:false}") boolean allowPublicReset) {
        this.clientRepository = clientRepository;
        this.environmentConfigRepository = environmentConfigRepository;
        this.adminUserRepository = adminUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditorAware = auditorAware;
        this.fileStoragePurger = fileStoragePurger;
        this.jdbcTemplate = jdbcTemplate;
        this.allowPublicReset = allowPublicReset;
    }

    @Override
    @Transactional
    @PreAuthorize("hasAuthority('platform:admin')")
    public void purge(UUID clientId, ClientPurgeRequestDto request) {
        Client client = clientRepository
                .findByIdAndStatusNot(clientId, StatusEnum.DELETED)
                .orElseThrow(ClientException::notFound);
        UUID operatorId = assertOperatorPassword(request.getPassword());
        assertConfirmation(client, request.getConfirmationSlug());

        String schema = resolveTenantSchema(clientId);
        if (schema != null) {
            fileStoragePurger.purgeTenantFiles(clientId, schema);
            if (PUBLIC_SCHEMA.equals(schema)) {
                resetPublicSchema();
            } else {
                jdbcTemplate.execute("DROP SCHEMA IF EXISTS \"" + schema + "\" CASCADE");
            }
        }

        deleteTalentRows(clientId);
        deleteAdminRows(clientId);
        log.warn(
                "Cliente #{} ({}) excluido fisicamente pelo operador {}. Dados do tenant: {}",
                client.getCode(),
                clientId,
                operatorId,
                schema == null ? "nenhum schema provisionado" : schema);
    }

    /**
     * Linhas da empresa no schema de plataforma do Portal de Vagas (gesint-backend): vagas indexadas e
     * vinculos das contas de candidato. A identidade do candidato fica: ela e do candidato, nao da empresa.
     */
    private void deleteTalentRows(UUID clientId) {
        for (String table : List.of("job_board_listing", "candidate_identity_link", "candidate_login_handoff")) {
            Boolean exists = jdbcTemplate.queryForObject(
                    "SELECT to_regclass('talent." + table + "') IS NOT NULL", Boolean.class);
            if (Boolean.TRUE.equals(exists)) {
                jdbcTemplate.update("DELETE FROM talent." + table + " WHERE client_id = ?", clientId);
            }
        }
    }

    private UUID assertOperatorPassword(String password) {
        UUID operatorId = auditorAware.getCurrentAuditor().orElseThrow(ClientException::purgePasswordInvalid);
        AdminUser operator = adminUserRepository
                .findActiveById(operatorId, StatusEnum.DELETED)
                .orElseThrow(ClientException::purgePasswordInvalid);
        if (!StringUtils.hasText(password)
                || !StringUtils.hasText(operator.getPasswordHash())
                || !passwordEncoder.matches(password, operator.getPasswordHash())) {
            throw ClientException.purgePasswordInvalid();
        }
        return operatorId;
    }

    private static void assertConfirmation(Client client, String typedSlug) {
        String expected = client.getSlug() == null ? "" : client.getSlug().trim().toLowerCase(Locale.ROOT);
        String typed = typedSlug == null ? "" : typedSlug.trim().toLowerCase(Locale.ROOT);
        if (expected.isEmpty() || !expected.equals(typed)) {
            throw ClientException.purgeConfirmationMismatch();
        }
    }

    /**
     * Schema do tenant que esta exclusao deve apagar, ou {@code null} quando o cliente nunca teve schema
     * criado. Recusa tudo o que poderia apagar dados de outro cliente ou da plataforma.
     */
    private String resolveTenantSchema(UUID clientId) {
        ClientEnvironmentConfig config = environmentConfigRepository
                .findByClientIdAndStatusNot(clientId, StatusEnum.DELETED)
                .orElse(null);
        if (config == null || !StringUtils.hasText(config.getDatabaseSchema())) {
            return null;
        }
        String schema = config.getDatabaseSchema().trim();
        String normalized = schema.toLowerCase(Locale.ROOT);

        if (PUBLIC_SCHEMA.equals(normalized)) {
            if (!allowPublicReset) {
                throw ClientException.purgePublicResetDisabled();
            }
            return PUBLIC_SCHEMA;
        }
        if (config.getDatabaseStrategy() != TenantDatabaseStrategyEnum.DEDICATED_SCHEMA) {
            throw ClientException.purgeExternalDatabase();
        }
        if (!SAFE_SCHEMA.matcher(schema).matches()
                || RESERVED_SCHEMAS.contains(normalized)
                || normalized.startsWith("pg_")) {
            throw ClientException.purgeSchemaNotAllowed();
        }
        Integer sharedWith = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM admin.client_environment_config e
                JOIN admin.client c ON c.id = e.client_id
                WHERE e.client_id <> ?
                  AND e.status <> 'DELETED'
                  AND c.status <> 'DELETED'
                  AND lower(e.database_schema) = lower(?)
                """,
                Integer.class,
                clientId,
                schema);
        if (sharedWith != null && sharedWith > 0) {
            throw ClientException.purgeSchemaShared();
        }
        Boolean exists = jdbcTemplate.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = ?)", Boolean.class, schema);
        return Boolean.TRUE.equals(exists) ? schema : null;
    }

    /**
     * Esvazia todas as tabelas de {@code public} numa unica instrucao, sem CASCADE: se uma tabela de
     * outro schema referenciar o {@code public}, o PostgreSQL recusa e nada e apagado.
     */
    private void resetPublicSchema() {
        List<String> tables = jdbcTemplate.queryForList(
                """
                SELECT format('%I.%I', schemaname, tablename)
                FROM pg_tables
                WHERE schemaname = 'public'
                  AND tablename <> 'flyway_schema_history'
                ORDER BY tablename
                """,
                String.class);
        if (tables.isEmpty()) {
            return;
        }
        jdbcTemplate.execute("TRUNCATE TABLE " + String.join(", ", tables) + " RESTART IDENTITY");
        log.warn("Schema public esvaziado ({} tabelas). Os dados padrao voltam na proxima subida do gesint-backend.",
                tables.size());
    }

    /**
     * Apaga o cliente de toda tabela do schema {@code admin} com coluna {@code client_id}. A lista vem do
     * catalogo do banco, entao uma tabela nova ligada ao cliente entra sem editar este servico.
     */
    private void deleteAdminRows(UUID clientId) {
        jdbcTemplate.update(
                """
                DELETE FROM admin.client_contracted_system_branch
                WHERE contracted_system_id IN (
                    SELECT id FROM admin.client_contracted_system WHERE client_id = ?
                )
                """,
                clientId);
        List<String> tables = jdbcTemplate.queryForList(
                """
                SELECT col.table_name
                FROM information_schema.columns col
                JOIN information_schema.tables tab
                  ON tab.table_schema = col.table_schema
                 AND tab.table_name = col.table_name
                WHERE col.table_schema = 'admin'
                  AND col.column_name = 'client_id'
                  AND tab.table_type = 'BASE TABLE'
                  AND col.table_name <> 'client'
                ORDER BY col.table_name
                """,
                String.class);
        for (String table : tables) {
            jdbcTemplate.update("DELETE FROM admin.\"" + table + "\" WHERE client_id = ?", clientId);
        }
        jdbcTemplate.update(
                "DELETE FROM admin.platform_outbox_event WHERE payload ->> 'clientId' = ?", clientId.toString());
        jdbcTemplate.update("DELETE FROM admin.client WHERE id = ?", clientId);
    }
}
