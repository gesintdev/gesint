package br.com.gesint.modules.cfg.access.actingprofile.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import br.com.gesint.core.tenant.TenantContextHolder;

/**
 * Insere os perfis de atuacao padrao em cada estabelecimento do schema do request.
 * Roda no cadastro de empresa; os estabelecimentos que ja existem foram cobertos pela V25 e pelo
 * sync do Admin. A funcao SQL e idempotente e nao reescreve nome nem descricao ja alterados.
 */
@Component
public class ActingProfilePresetSeeder {

    private static final Logger log = LoggerFactory.getLogger(ActingProfilePresetSeeder.class);

    private final JdbcTemplate jdbcTemplate;

    public ActingProfilePresetSeeder(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** Schema do tenant do request. No localhost, o contexto aponta para public. */
    public void seedCurrentSchema() {
        String schema = TenantContextHolder.getOptional()
                .map(context -> context.schema())
                .filter(value -> value != null && !value.isBlank())
                .orElseGet(() -> jdbcTemplate.queryForObject("SELECT current_schema()", String.class));
        Integer inserted = jdbcTemplate.queryForObject(
                "SELECT public.gesint_seed_acting_profile_presets(?)", Integer.class, schema);
        if (inserted != null && inserted > 0) {
            log.info("Perfis de atuacao padrao inseridos em {}: {}.", schema, inserted);
        }
    }
}
