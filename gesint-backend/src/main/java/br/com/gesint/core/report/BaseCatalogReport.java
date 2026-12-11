package br.com.gesint.core.report;

import java.util.Set;

import br.com.gesint.core.report.ReportBlock.Cell;

/**
 * Base dos relatorios do catalogo: arquivo, subtitulo com o periodo e a identificacao do
 * relatorio. Cada relatorio so carrega os dados e escolhe os blocos.
 */
public abstract class BaseCatalogReport<R> implements CatalogReport<R> {

    private final Set<String> systems;
    private final String key;
    private final String authority;

    protected BaseCatalogReport(Set<String> systems, String key, String authority) {
        this.systems = Set.copyOf(systems);
        this.key = key;
        this.authority = authority;
    }

    protected BaseCatalogReport(String system, String key, String authority) {
        this(Set.of(system), key, authority);
    }

    @Override
    public Set<String> systems() {
        return systems;
    }

    @Override
    public String key() {
        return key;
    }

    @Override
    public String authority() {
        return authority;
    }

    /** Prefixo do arquivo, ex.: "horas-extras". */
    protected abstract String slug();

    /** Frase curta no cabecalho, depois do periodo. */
    protected abstract String description();

    @Override
    public String filename(ReportFilterDto filter) {
        return filter.hasPeriod()
                ? slug() + "-" + filter.getStartDate() + "-a-" + filter.getEndDate() + ".pdf"
                : slug() + ".pdf";
    }

    /** Documento ja com titulo e subtitulo ("periodo · descricao"). */
    protected ReportDocument start(ReportFilterDto filter) {
        String subtitle = filter.hasPeriod()
                ? ReportFormat.period(filter.getStartDate(), filter.getEndDate()) + " · " + description()
                : description();
        return ReportDocument.titled(title()).subtitle(subtitle);
    }

    /** Nome com a matricula em cinza. */
    protected static Cell person(String name, Integer code) {
        Cell cell = Cell.of(ReportFormat.orDash(name));
        return code == null ? cell : cell.withSuffix(String.valueOf(code));
    }
}
