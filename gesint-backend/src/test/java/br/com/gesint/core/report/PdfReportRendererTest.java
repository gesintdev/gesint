package br.com.gesint.core.report;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;

import br.com.gesint.core.report.ReportBlock.Badge;
import br.com.gesint.core.report.ReportBlock.Card;
import br.com.gesint.core.report.ReportBlock.CardLine;
import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Company;
import br.com.gesint.core.report.ReportBlock.Field;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.ReportBlock.Signature;

class PdfReportRendererTest {

    private static final ReportHeader HEADER = new ReportHeader(
            "Empresa Teste Ltda", "12345678000190", "Maria Gestora",
            OffsetDateTime.of(2026, 12, 11, 9, 30, 0, 0, ZoneOffset.ofHours(-3)));

    private final PdfReportRenderer renderer = new PdfReportRenderer(null);

    @Test
    void rendersEveryBlockInsideTheStandardShell() throws IOException {
        ReportDocument document = ReportDocument.titled("Relatório de teste com um título bem longo para quebrar a linha")
                .subtitle("01/12/2026 a 31/12/2026")
                .badge("Prévia", ReportTone.WARNING)
                .section("Resumo", "Descrição da seção")
                .fields(null, Field.of("Colaborador", "Ana Souza"), new Field("Escala", "44h semanais", 2))
                .kpis(Kpi.of("Trabalhado", "160h00"), new Kpi("Saldo", "+02h00", ReportTone.SUCCESS))
                .table(
                        List.of(Column.left("Nome", 2), Column.right("Horas", 1)),
                        List.of(Row.of(Cell.of("Ana Souza").withSuffix("12"), Cell.strong("+01h00", ReportTone.SUCCESS)),
                                Row.shaded(Cell.muted("Folga"), Cell.of(""))),
                        "Vazio")
                .table(List.of(Column.left("Nada", 1)), List.of(), "Nenhum registro no teste.")
                .cards(new Card("Banco de horas", List.of(CardLine.of("Saldo final", "+02h00"))))
                .note("Observação do relatório.")
                .signatures(new Signature("Colaborador", "Ciente."), new Signature("Empresa", null));

        String text = text(renderer.render(document, HEADER));

        assertThat(text).contains(
                "Relatório de teste com um título", "01/12/2026 a 31/12/2026", "Empresa Teste Ltda", "CNPJ 12.345.678/0001-90",
                "Prévia", "Ana Souza", "160h00", "Nenhum registro no teste.", "Banco de horas",
                "Observação do relatório.", "Gerado pelo Gesint em 11/12/2026 às 09:30 por Maria Gestora",
                "Página 1 de 1");
    }

    @Test
    void repeatsTheHeaderWithTheNewContextAfterAPageBreak() throws IOException {
        ReportDocument document = ReportDocument.titled("Espelho de ponto")
                .subtitle("Período A")
                .company("Filial Norte", null)
                .note("Primeira pessoa")
                .headerChange("Período B", new Badge("Fechado", ReportTone.SUCCESS), new Company("Filial Sul", null))
                .pageBreak()
                .note("Segunda pessoa");

        byte[] pdf = renderer.render(document, HEADER);

        try (PDDocument loaded = Loader.loadPDF(pdf)) {
            assertThat(loaded.getNumberOfPages()).isEqualTo(2);
            assertThat(page(loaded, 1)).contains("Período A", "Filial Norte", "Primeira pessoa", "Página 1 de 2");
            assertThat(page(loaded, 2)).contains("Período B", "Filial Sul", "Fechado", "Segunda pessoa", "Página 2 de 2");
        }
    }

    @Test
    void landscapeTablesRepeatTheirHeaderOnEveryPage() throws IOException {
        List<Row> rows = new ArrayList<>();
        for (int i = 0; i < 120; i++) {
            rows.add(Row.of(Cell.of("Linha " + i)));
        }
        byte[] pdf = renderer.render(
                ReportDocument.titled("Longo").landscape().table(List.of(Column.left("Coluna", 1)), rows, null), HEADER);

        try (PDDocument loaded = Loader.loadPDF(pdf)) {
            assertThat(loaded.getNumberOfPages()).isGreaterThan(1);
            // OpenPDF grava a paisagem como pagina retrato girada 90 graus.
            var first = loaded.getPage(0);
            boolean landscape = first.getRotation() % 180 == 90
                    ? first.getMediaBox().getHeight() > first.getMediaBox().getWidth()
                    : first.getMediaBox().getWidth() > first.getMediaBox().getHeight();
            assertThat(landscape).isTrue();
            assertThat(page(loaded, 2)).contains("Coluna");
        }
    }

    private static String text(byte[] pdf) throws IOException {
        try (PDDocument loaded = Loader.loadPDF(pdf)) {
            return new PDFTextStripper().getText(loaded);
        }
    }

    private static String page(PDDocument document, int page) throws IOException {
        PDFTextStripper stripper = new PDFTextStripper();
        stripper.setStartPage(page);
        stripper.setEndPage(page);
        return stripper.getText(document);
    }
}
