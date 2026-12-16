package br.com.gesint.core.persistence.seed;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

/**
 * Migrations do Client que gravam dados padrao (catalogo, permissoes, perfis). Sao reexecutadas, em
 * ordem de versao, quando o schema {@code public} e esvaziado em desenvolvimento (exclusao fisica do
 * cliente dev-public no Admin). Por isso toda migration com dado a partir da V2 tem que poder rodar
 * de novo: DDL com {@code IF NOT EXISTS} / {@code OR REPLACE} e INSERT com {@code ON CONFLICT} ou
 * {@code NOT EXISTS}. {@code PublicSeedMigrationRerunTest} quebra o build quando isso nao vale.
 *
 * <p>A V1 (baseline de DDL e enums de {@code gesint_types}) fica de fora: a estrutura nao e apagada.
 */
public final class PublicSeedMigrationScripts {

    public static final String LOCATION = "classpath*:db/migration/V*__*.sql";

    private static final Pattern VERSION = Pattern.compile("^V(\\d+(?:[._]\\d+)*)__.+\\.sql$");
    private static final Pattern DATA_STATEMENT = Pattern.compile(
            "\\b(INSERT\\s+INTO|UPDATE\\s+[\\w.\"%$]+\\s+(?:\\w+\\s+)?SET|DELETE\\s+FROM)\\b",
            Pattern.CASE_INSENSITIVE);
    private static final BigDecimal FIRST_SEED_VERSION = BigDecimal.valueOf(2);

    public record Script(String fileName, BigDecimal version, String sql) {}

    private PublicSeedMigrationScripts() {}

    /** Migrations a partir da V2 que inserem, alteram ou apagam dados, em ordem de versao. */
    public static List<Script> load() throws IOException {
        Resource[] resources = new PathMatchingResourcePatternResolver().getResources(LOCATION);
        List<Script> scripts = new ArrayList<>();
        for (Resource resource : resources) {
            String fileName = resource.getFilename();
            if (fileName == null) {
                continue;
            }
            Matcher matcher = VERSION.matcher(fileName);
            if (!matcher.matches()) {
                continue;
            }
            BigDecimal version = new BigDecimal(matcher.group(1).replace('_', '.'));
            if (version.compareTo(FIRST_SEED_VERSION) < 0) {
                continue;
            }
            String sql;
            try (InputStream in = resource.getInputStream()) {
                sql = new String(in.readAllBytes(), StandardCharsets.UTF_8);
            }
            if (DATA_STATEMENT.matcher(sql).find()) {
                scripts.add(new Script(fileName, version, sql));
            }
        }
        scripts.sort(Comparator.comparing(Script::version));
        return scripts;
    }
}
