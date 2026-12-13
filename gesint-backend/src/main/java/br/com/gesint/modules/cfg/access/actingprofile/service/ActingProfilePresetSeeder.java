package br.com.gesint.modules.cfg.access.actingprofile.service;

import java.util.LinkedHashSet;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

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

    public ActingProfilePresetSeeder(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** Schema do tenant do request. No localhost, o contexto aponta para public. */
    public void seedCurrentSchema() {
        String schema = TenantContextHolder.getOptional()
                .map(context -> context.schema())
                .filter(value -> value != null && !value.isBlank())
                .orElse(null);
        Integer inserted = schema == null
                ? jdbcTemplate.queryForObject(
                        "SELECT public.gesint_seed_acting_profile_presets(current_schema())", Integer.class)
                : jdbcTemplate.queryForObject(
                        "SELECT public.gesint_seed_acting_profile_presets(?)", Integer.class, schema);
        if (inserted != null && inserted > 0) {
            log.info("Perfis de atuacao padrao inseridos em {}: {}.", schema == null ? "schema atual" : schema, inserted);
        }
    }

    /** Public e cada schema de tenant que ja tem filial e a tabela de atuacao. */
    public int seedAllSchemas() {
        Set<String> schemas = new LinkedHashSet<>(jdbcTemplate.queryForList(SELECT_READY_SCHEMAS, String.class));
        int inserted = 0;
        for (String schema : schemas) {
            try {
                Integer count = jdbcTemplate.queryForObject(
                        "SELECT public.gesint_seed_acting_profile_presets(?)", Integer.class, schema);
                if (count != null) {
                    inserted += count;
                }
            } catch (DataAccessException ex) {
                log.warn("Perfis de atuacao nao semeados em {}: {}", schema, ex.getMostSpecificCause().getMessage());
            }
        }
        return inserted;
    }
}
