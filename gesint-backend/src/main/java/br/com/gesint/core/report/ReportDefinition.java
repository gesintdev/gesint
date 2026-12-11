package br.com.gesint.core.report;

import java.util.List;

/**
 * Contrato de um relatorio PDF: carrega as linhas e monta o conteudo em blocos. A casca visual
 * (cabecalho, cores, tipografia, rodape) e sempre a do {@link PdfReportRenderer}.
 *
 * @param <F> filtro recebido pelo relatorio
 * @param <R> linha carregada para o relatorio
 */
public interface ReportDefinition<F, R> {

    String title();

    String filename(F filter);

    List<R> load(F filter);

    ReportDocument document(F filter, List<R> rows);

    default String auditDetail(List<R> rows) {
        return title() + " (" + rows.size() + " registros)";
    }
}
