package br.com.gesint.core.report;

import java.util.Set;

/**
 * Relatorio publicado no catalogo: basta ser um bean. Aparece em
 * {@code GET /api/v1/reports/{sistema}/{key}} e exige {@code {sistema}report:read} mais
 * {@link #authority()}.
 */
public interface CatalogReport<R> extends ReportDefinition<ReportFilterDto, R> {

    /** Sistemas cujo menu Relatorios oferece este relatorio ("dp", "rh", "gp"). */
    Set<String> systems();

    /** Segmento da URL, ex.: "overtime". */
    String key();

    /** Permissao dos dados mostrados, ex.: "attendance:read". */
    String authority();

    default boolean requiresPeriod() {
        return true;
    }
}
