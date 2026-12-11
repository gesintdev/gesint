package br.com.gesint.core.report;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Component;

/** Indice dos relatorios publicados, por sistema e chave. Usado tambem no {@code @PreAuthorize}. */
@Component("reportCatalog")
public class ReportCatalog {

    /** Permissao que ninguem tem: relatorio inexistente nunca passa. */
    static final String UNKNOWN = "report:unknown";

    private final Map<String, CatalogReport<?>> reports = new HashMap<>();

    public ReportCatalog(List<CatalogReport<?>> available) {
        for (CatalogReport<?> report : available) {
            for (String system : report.systems()) {
                CatalogReport<?> previous = reports.put(id(system, report.key()), report);
                if (previous != null) {
                    throw new IllegalStateException("Relatório duplicado no catálogo: " + system + "/" + report.key());
                }
            }
        }
    }

    public Optional<CatalogReport<?>> find(String system, String key) {
        return Optional.ofNullable(reports.get(id(system, key)));
    }

    public String authority(String system, String key) {
        return find(system, key).map(CatalogReport::authority).orElse(UNKNOWN);
    }

    private static String id(String system, String key) {
        return system + "/" + key;
    }
}
