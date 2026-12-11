package br.com.gesint.core.report;

import java.util.List;

/**
 * Blocos de conteudo de um relatorio. O relatorio so escolhe os blocos e os dados; o desenho
 * (cores, bordas, fontes, espacos) e sempre o do {@link PdfReportRenderer}.
 */
public sealed interface ReportBlock {

    /** Titulo de secao com descricao opcional (ex.: "Banco de horas", "Ocorrencias"). */
    record Section(String title, String description) implements ReportBlock {}

    /** Grade de identificacao: rotulo pequeno e valor em negrito (ex.: colaborador, cargo). */
    record Fields(List<Field> fields, float[] widths) implements ReportBlock {}

    /** Linha de indicadores em caixas (ex.: horas trabalhadas, pendencias). */
    record Kpis(List<Kpi> kpis) implements ReportBlock {}

    /** Tabela de dados com cabecalho repetido a cada pagina. */
    record Table(List<Column> columns, List<Row> rows, String emptyMessage) implements ReportBlock {}

    /** Cartoes de resumo lado a lado, cada um com linhas rotulo/valor. */
    record Cards(List<Card> cards) implements ReportBlock {}

    /** Texto de observacao (regra de calculo, base legal). */
    record Note(String text) implements ReportBlock {}

    /** Linhas de assinatura no fim do documento. */
    record Signatures(List<Signature> signatures) implements ReportBlock {}

    /** Quebra de pagina (ex.: um espelho por colaborador no mesmo arquivo). */
    record PageBreak() implements ReportBlock {}

    /**
     * Troca o cabecalho das proximas paginas (subtitulo, selo e empregador). Usado quando um
     * arquivo junta documentos de pessoas diferentes.
     */
    record HeaderChange(String subtitle, Badge badge, Company company) implements ReportBlock {}

    // --- Partes dos blocos -------------------------------------------------------------------

    record Field(String label, String value, int span) {
        public static Field of(String label, String value) {
            return new Field(label, value, 1);
        }
    }

    record Kpi(String label, String value, ReportTone tone) {
        public static Kpi of(String label, String value) {
            return new Kpi(label, value, ReportTone.DEFAULT);
        }
    }

    enum Align {
        LEFT,
        CENTER,
        RIGHT
    }

    record Column(String label, float weight, Align align) {
        public static Column left(String label, float weight) {
            return new Column(label, weight, Align.LEFT);
        }

        public static Column center(String label, float weight) {
            return new Column(label, weight, Align.CENTER);
        }

        public static Column right(String label, float weight) {
            return new Column(label, weight, Align.RIGHT);
        }
    }

    /** Celula: texto principal com tom/negrito e um complemento opcional em cinza. */
    record Cell(String text, ReportTone tone, boolean bold, String suffix) {
        public static Cell of(String text) {
            return new Cell(text, ReportTone.DEFAULT, false, null);
        }

        public static Cell muted(String text) {
            return new Cell(text, ReportTone.MUTED, false, null);
        }

        public static Cell strong(String text, ReportTone tone) {
            return new Cell(text, tone, true, null);
        }

        public Cell withSuffix(String extra) {
            return new Cell(text, tone, bold, extra);
        }
    }

    /** Linha da tabela; {@code shaded} pinta o fundo (dia de descanso, subtotal). */
    record Row(List<Cell> cells, boolean shaded) {
        public static Row of(Cell... cells) {
            return new Row(List.of(cells), false);
        }

        public static Row shaded(Cell... cells) {
            return new Row(List.of(cells), true);
        }
    }

    record Card(String title, List<CardLine> lines) {}

    record CardLine(String label, String value, ReportTone tone) {
        public static CardLine of(String label, String value) {
            return new CardLine(label, value, ReportTone.DEFAULT);
        }
    }

    record Signature(String role, String text) {}

    /** Selo do cabecalho (ex.: "Fechado em ...", "Previa"). */
    record Badge(String text, ReportTone tone) {}

    /** Empregador mostrado no cabecalho quando difere da empresa principal. */
    record Company(String name, String cnpj) {}
}
