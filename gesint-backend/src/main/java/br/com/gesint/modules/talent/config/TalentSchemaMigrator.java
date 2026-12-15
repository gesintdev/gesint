package br.com.gesint.modules.talent.config;

import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.stereotype.Component;

/**
 * Aplica as migrations do schema de plataforma {@code talent} (Portal de Vagas e, depois, a conta
 * unica do candidato). Nao e tenant: tem Flyway e historico proprios ({@code db/talent},
 * {@code talent.flyway_schema_history}), no mesmo modelo do schema {@code site} do gesint-site.
 * Nao e um bean {@code Flyway} para nao desligar a autoconfiguracao do Flyway do Client.
 */
@Component
public class TalentSchemaMigrator implements InitializingBean {

    public static final String SCHEMA = "talent";

    private final DataSource dataSource;

    public TalentSchemaMigrator(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public void afterPropertiesSet() {
        Flyway.configure()
                .dataSource(dataSource)
                .schemas(SCHEMA)
                .defaultSchema(SCHEMA)
                .createSchemas(true)
                .locations("classpath:db/talent")
                .table("flyway_schema_history")
                .load()
                .migrate();
    }
}
