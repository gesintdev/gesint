package br.com.gesint.core.report;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** PDF de qualquer relatorio do catalogo: {@code /api/v1/reports/{sistema}/{relatorio}}. */
@RestController
@RequestMapping("/api/v1/reports")
public class ReportCatalogController {

    private final IReportCatalogService service;
    private final ReportCatalog catalog;

    public ReportCatalogController(IReportCatalogService service, ReportCatalog catalog) {
        this.service = service;
        this.catalog = catalog;
    }

    @GetMapping(value = "/{system}/{report}", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> generate(
            @PathVariable String system, @PathVariable String report, @Valid @ModelAttribute ReportFilterDto filter) {
        if (catalog.find(system, report).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Relatório não encontrado");
        }
        return ReportResponses.pdf(service.generate(system, report, filter));
    }
}
