package br.com.gesint.core.persistence.seed;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;

import javax.sql.DataSource;

import org.flywaydb.core.api.callback.Callback;
import org.flywaydb.core.api.callback.Context;
import org.flywaydb.core.api.callback.Event;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Depois do Flyway, repopula o schema {@code public} quando ele foi esvaziado. Isso acontece em dev
 * quando o Admin exclui fisicamente o cliente que usa o {@code public} (TRUNCATE de todas as tabelas,
 * menos {@code flyway_schema_history}). Sem permissao cadastrada, o {@code public} e considerado vazio
 * e as migrations de dados ({@link PublicSeedMigrationScripts}) rodam de novo numa unica transacao.
 *
 * <p>Em banco novo ou ja populado nao faz nada: a V2 acabou de preencher {@code permission}.
 */
@Component
public class PublicSeedRestoreFlywayCallback implements Callback {

    private static final Logger log = LoggerFactory.getLogger(PublicSeedRestoreFlywayCallback.class);

    @Override
    public boolean supports(Event event, Context context) {
        return event == Event.AFTER_MIGRATE;
    }

    @Override
    public boolean canHandleInTransaction(Event event, Context context) {
        return true;
    }

    @Override
    public void handle(Event event, Context context) {
        DataSource dataSource = context.getConfiguration().getDataSource();
        try (Connection connection = dataSource.getConnection()) {
            if (!publicWasEmptied(connection)) {
                return;
            }
            List<PublicSeedMigrationScripts.Script> scripts = PublicSeedMigrationScripts.load();
            log.warn("Schema public sem dados padrao: reexecutando {} migrations de dados.", scripts.size());
            boolean autoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);
            try (Statement statement = connection.createStatement()) {
                for (PublicSeedMigrationScripts.Script script : scripts) {
                    statement.execute("SET search_path TO public");
                    statement.execute(script.sql());
                    log.info("Dados padrao reaplicados: {}", script.fileName());
                }
                statement.execute("SET search_path TO public");
                connection.commit();
            } catch (SQLException ex) {
                connection.rollback();
                throw ex;
            } finally {
                connection.setAutoCommit(autoCommit);
            }
            log.warn("Schema public repopulado com os dados padrao das migrations.");
        } catch (Exception ex) {
            throw new IllegalStateException("Falha ao repopular os dados padrao do schema public", ex);
        }
    }

    @Override
    public String getCallbackName() {
        return "public-seed-restore";
    }

    private static boolean publicWasEmptied(Connection connection) throws SQLException {
        try (Statement statement = connection.createStatement();
                ResultSet rs = statement.executeQuery(
                        """
                        SELECT to_regclass('public.permission') IS NOT NULL
                           AND NOT EXISTS (SELECT 1 FROM public.permission)
                        """)) {
            return rs.next() && rs.getBoolean(1);
        }
    }
}
