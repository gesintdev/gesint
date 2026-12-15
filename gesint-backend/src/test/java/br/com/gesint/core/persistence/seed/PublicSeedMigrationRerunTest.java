package br.com.gesint.core.persistence.seed;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;

/**
 * Garante que as migrations de dados possam rodar de novo sobre um {@code public} ja estruturado
 * ({@link PublicSeedRestoreFlywayCallback}). Migration nova com dado padrao precisa de DDL com
 * {@code IF NOT EXISTS}/{@code OR REPLACE} e INSERT com {@code ON CONFLICT} ou {@code NOT EXISTS}.
 */
class PublicSeedMigrationRerunTest {

    /** A V2 so roda de novo com as tabelas vazias (logo depois do TRUNCATE): INSERT puro e seguro. */
    private static final String BASELINE_CATALOG = "V2__baseline_catalog.sql";

    private static final List<Rule> DDL_RULES = List.of(
            new Rule("CREATE TABLE sem IF NOT EXISTS", "\\bCREATE\\s+TABLE\\s+(?!IF\\s+NOT\\s+EXISTS)"),
            new Rule(
                    "CREATE INDEX sem IF NOT EXISTS",
                    "\\bCREATE\\s+(?:UNIQUE\\s+)?INDEX\\s+(?!IF\\s+NOT\\s+EXISTS)(?!CONCURRENTLY\\s+IF\\s+NOT\\s+EXISTS)"),
            new Rule("ADD COLUMN sem IF NOT EXISTS", "\\bADD\\s+COLUMN\\s+(?!IF\\s+NOT\\s+EXISTS)"),
            new Rule("CREATE TYPE (enum fica na V1)", "\\bCREATE\\s+TYPE\\b"),
            new Rule("CREATE FUNCTION sem OR REPLACE", "\\bCREATE\\s+FUNCTION\\b"),
            new Rule("CREATE VIEW sem OR REPLACE", "\\bCREATE\\s+VIEW\\b"),
            new Rule("CREATE SEQUENCE sem IF NOT EXISTS", "\\bCREATE\\s+SEQUENCE\\s+(?!IF\\s+NOT\\s+EXISTS)"));

    private static final Pattern INSERT = Pattern.compile("\\bINSERT\\s+INTO\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern INSERT_GUARD =
            Pattern.compile("\\bON\\s+CONFLICT\\b|\\bNOT\\s+EXISTS\\b|\\bIS\\s+NULL\\b", Pattern.CASE_INSENSITIVE);

    @Test
    void dataMigrationsAreLoadedInVersionOrder() throws Exception {
        List<PublicSeedMigrationScripts.Script> scripts = PublicSeedMigrationScripts.load();

        assertThat(scripts).isNotEmpty();
        assertThat(scripts.get(0).fileName()).isEqualTo(BASELINE_CATALOG);
        assertThat(scripts).extracting(PublicSeedMigrationScripts.Script::fileName)
                .noneMatch(name -> name.startsWith("V1__"));
    }

    @Test
    void dataMigrationsCanRunAgain() throws Exception {
        List<String> violations = new ArrayList<>();
        for (PublicSeedMigrationScripts.Script script : PublicSeedMigrationScripts.load()) {
            String sql = stripComments(script.sql());
            // DDL dinamico (EXECUTE format('CREATE TABLE ...')) vem protegido por IF to_regclass(...) no plpgsql.
            String staticSql = stripStringLiterals(sql);
            for (Rule rule : DDL_RULES) {
                if (rule.pattern().matcher(staticSql).find()) {
                    violations.add(script.fileName() + ": " + rule.description());
                }
            }
            if (!BASELINE_CATALOG.equals(script.fileName())) {
                Matcher insert = INSERT.matcher(sql);
                while (insert.find()) {
                    int end = sql.indexOf(';', insert.end());
                    String statement = sql.substring(insert.start(), end < 0 ? sql.length() : end);
                    if (!INSERT_GUARD.matcher(statement).find()) {
                        violations.add(script.fileName() + ": INSERT sem ON CONFLICT/NOT EXISTS -> "
                                + statement.lines().findFirst().orElse("").trim());
                    }
                }
            }
        }
        assertThat(violations)
                .as("Migrations de dados precisam poder rodar de novo (ver PublicSeedMigrationScripts)")
                .isEmpty();
    }

    private static String stripStringLiterals(String sql) {
        return sql.replaceAll("'(?:[^']|'')*'", "''");
    }

    private static String stripComments(String sql) {
        return sql.replaceAll("(?m)--.*$", "").replaceAll("(?s)/\\*.*?\\*/", "");
    }

    private record Rule(String description, Pattern pattern) {
        Rule(String description, String regex) {
            this(description, Pattern.compile(regex, Pattern.CASE_INSENSITIVE));
        }
    }
}
