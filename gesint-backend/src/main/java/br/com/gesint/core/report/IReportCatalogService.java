package br.com.gesint.core.report;

public interface IReportCatalogService {

    GeneratedReport generate(String system, String key, ReportFilterDto filter);
}
