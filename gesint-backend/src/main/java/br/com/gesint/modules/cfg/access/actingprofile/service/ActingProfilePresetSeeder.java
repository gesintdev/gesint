package br.com.gesint.modules.cfg.access.actingprofile.service;

import java.util.LinkedHashSet;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import br.com.gesint.core.tenant.TenantContextHolder;

/**
 * Insere os perfis de atuacao padrao na matriz e em cada filial cadastrada.
 * A funcao SQL e idempotente e nao reescreve nome nem descricao ja alterados.
 */
@Component
public class ActingProfilePresetSeeder {

    private static final Logger log = LoggerFactory.getLogger(ActingProfilePresetSeeder.class);

    private static final String SELECT_READY_SCHEMAS =
            """
            SELECT n.nspname
              FROM pg_namespace n
             WHERE n.nspname <> 'admin'
               AND n.nspname <> 'gesint_types'
               AND n.nspname <> 'information_schema'
               AND n.nspname NOT LIKE 'pg\\_%' ESCAPE '\\'
               AND to_regclass(format('%I.company', n.nspname)) IS NOT NULL
               AND to_regclass(format('%I.acting_profile', n.nspname)) IS NOT NULL
             ORDER BY 1
            """;

    private final JdbcTemplate jdbcTemplate;
    private final TransactionTemplate requiresNew;
    /** Schema ja semeado neste processo. Filial nova chama {@link #seedCurrentSchema()} de novo. */
    private final Set<String> ensuredSchemas = ConcurrentHashMap.newKeySet();

    public ActingProfilePresetSeeder(JdbcTemplate jdbcTemplate, PlatformTransactionManager transactionManager) {
        this.jdbcTemplate = jdbcTemplate;
        this.requiresNew = new TransactionTemplate(transactionManager);
        this.requiresNew.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /**
     * Completa o catalogo do schema do request. A listagem e somente leitura; a insercao
     * precisa de outra transacao, senao o Postgres recusa o INSERT.
     */
    public void ensureCurrentSchema() {
        String schema = resolveSchema();
        if (schema == null || schema.isBlank() || ensuredSchemas.contains(schema)) {
            return;
        }
        seedResolved(schema);
        ensuredSchemas.add(schema);
    }

    /** Schema do tenant do request. No localhost, o contexto aponta para public. */
    public void seedCurrentSchema() {
        seedResolved(resolveSchema());
    }

    private void seedResolved(String schema) {
        Runnable insert = () -> {
            insertPresets(schema);
        };
        try {
            if (TransactionSynchronizationManager.isCurrentTransactionReadOnly()) {
                requiresNew.executeWithoutResult(status -> insert.run());
            } else {
                insert.run();
            }
        } catch (DataAccessException ex) {
            log.warn(
                    "Perfis de atuacao nao semeados em {}: {}",
                    schema,
                    ex.getMostSpecificCause().getMessage());
            throw ex;
        }
    }

    private int insertPresets(String schema) {
        Integer inserted = jdbcTemplate.queryForObject(
                "SELECT public.gesint_seed_acting_profile_presets(?)", Integer.class, schema);
        int count = inserted == null ? 0 : inserted;
        if (count > 0) {
            log.info("Perfis de atuacao padrao inseridos em {}: {}.", schema, count);
        }
        return count;
    }

    private String resolveSchema() {
        return TenantContextHolder.getOptional()
                .map(context -> context.schema())
                .filter(value -> value != null && !value.isBlank())
                .orElseGet(() -> jdbcTemplate.queryForObject("SELECT current_schema()", String.class));
    }

    /** Public e cada schema de tenant que ja tem filial e a tabela de atuacao. */
    public int seedAllSchemas() {
        Set<String> schemas = new LinkedHashSet<>(jdbcTemplate.queryForList(SELECT_READY_SCHEMAS, String.class));
        int inserted = 0;
        for (String schema : schemas) {
            try {
                int count = insertPresets(schema);
                inserted += count;
                if (count > 0) {
                    ensuredSchemas.add(schema);
                }
            } catch (DataAccessException ex) {
                log.warn("Perfis de atuacao nao semeados em {}: {}", schema, ex.getMostSpecificCause().getMessage());
            }
        }
        return inserted;
    }
}
