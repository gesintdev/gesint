package br.com.gesint.core.report;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/** Gera qualquer relatorio do catalogo: menu do sistema + permissao dos dados do relatorio. */
@Service
public class ReportCatalogService implements IReportCatalogService {

    private final ReportCatalog catalog;
    private final ReportExporter exporter;

    public ReportCatalogService(ReportCatalog catalog, ReportExporter exporter) {
        this.catalog = catalog;
        this.exporter = exporter;
    }

    @Override
    @PreAuthorize("hasAuthority(#system + 'report:read') and hasAuthority(@reportCatalog.authority(#system, #key))")
    public GeneratedReport generate(String system, String key, ReportFilterDto filter) {
        CatalogReport<?> report = catalog.find(system, key)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Relatório não encontrado"));
        if (report.requiresPeriod() && !filter.hasPeriod()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe o período do relatório");
        }
        return exporter.export(report, filter);
    }
}
