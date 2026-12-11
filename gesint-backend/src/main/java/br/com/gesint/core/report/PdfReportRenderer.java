package br.com.gesint.core.report;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.util.List;

import org.springframework.stereotype.Component;

import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.ColumnText;
import com.lowagie.text.pdf.PdfContentByte;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfPageEventHelper;
import com.lowagie.text.pdf.PdfTemplate;
import com.lowagie.text.pdf.PdfWriter;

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

/**
 * Desenha qualquer {@link ReportDocument} na casca padrao do Gesint (modelo do espelho de ponto):
 * cabecalho com titulo, periodo, empregador e selo sobre a regua azul; blocos de conteudo; rodape
 * com origem, usuario e "Pagina X de Y". Relatorio novo nao mexe aqui: so monta o documento.
 */
@Component
public class PdfReportRenderer {

    private static final int MAX_KPIS_PER_ROW = 6;

    private final ReportHeaderProvider headerProvider;

    public PdfReportRenderer(ReportHeaderProvider headerProvider) {
        this.headerProvider = headerProvider;
    }

    public byte[] render(ReportDocument report) {
        return render(report, headerProvider.current());
    }

    public byte[] render(ReportDocument report, ReportHeader header) {
        try {
            return doRender(report, header);
        } catch (DocumentException ex) {
            throw new ReportGenerationException("Falha ao gerar o relatório " + report.title(), ex);
        }
    }

    private byte[] doRender(ReportDocument report, ReportHeader header) throws DocumentException {
        Rectangle size = report.isLandscape() ? PageSize.A4.rotate() : PageSize.A4;
        Document document = new Document(
                size, ReportTheme.PAGE_MARGIN, ReportTheme.PAGE_MARGIN, ReportTheme.PAGE_MARGIN, ReportTheme.PAGE_MARGIN_BOTTOM);
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        PdfWriter writer = PdfWriter.getInstance(document, output);
        writer.setPageEvent(new Footer(footerText(header)));
        document.addTitle(report.title());
        document.addCreator("Gesint");
        document.open();

        HeaderState state = new HeaderState(report.subtitle(), report.badge(), report.company());
        document.add(header(report.title(), state, header));
        boolean first = true;
        for (ReportBlock block : report.blocks()) {
            switch (block) {
                case ReportBlock.HeaderChange change -> state = state.apply(change);
                case ReportBlock.PageBreak ignored -> {
                    document.newPage();
                    document.add(header(report.title(), state, header));
                    first = true;
                }
                default -> {
                    document.add(gap(first ? 8 : spacingBefore(block)));
                    document.add(element(block));
                    first = false;
                }
            }
        }
        document.close();
        return output.toByteArray();
    }

    private static float spacingBefore(ReportBlock block) {
        return block instanceof ReportBlock.Signatures ? 26 : ReportTheme.BLOCK_GAP;
    }

    private static Element element(ReportBlock block) {
        return switch (block) {
            case ReportBlock.Section section -> section(section);
            case ReportBlock.Fields fields -> fields(fields);
            case ReportBlock.Kpis kpis -> kpis(kpis.kpis());
            case ReportBlock.Table table -> table(table);
            case ReportBlock.Cards cards -> cards(cards.cards());
            case ReportBlock.Note note -> note(note.text());
            case ReportBlock.Signatures signatures -> signatures(signatures.signatures());
            case ReportBlock.PageBreak ignored -> gap(0);
            case ReportBlock.HeaderChange ignored -> gap(0);
        };
    }

    // --- Cabecalho ---------------------------------------------------------------------------

    private static PdfPTable header(String title, HeaderState state, ReportHeader header) {
        PdfPTable table = new PdfPTable(new float[] {1.25f, 1f});
        table.setWidthPercentage(100);

        PdfPCell left = ruledCell();
        left.addElement(new Paragraph(ReportTheme.TITLE.getSize() * 1.2f, title, ReportTheme.TITLE));
        if (state.subtitle() != null && !state.subtitle().isBlank()) {
            Paragraph subtitle = new Paragraph(ReportTheme.SUBTITLE.getSize() * 1.35f, state.subtitle(), ReportTheme.SUBTITLE);
            subtitle.setSpacingBefore(2);
            left.addElement(subtitle);
        }
        table.addCell(left);

        PdfPCell right = ruledCell();
        right.setHorizontalAlignment(Element.ALIGN_RIGHT);
        Company company = state.company();
        String companyName = company != null && company.name() != null ? company.name() : header.companyName();
        String cnpj = company != null && company.cnpj() != null ? company.cnpj() : header.companyCnpj();
        right.addElement(aligned(new Paragraph(ReportFormat.orDash(companyName).equals("-") ? "Empregador" : companyName,
                ReportTheme.VALUE)));
        if (cnpj != null) {
            right.addElement(aligned(new Paragraph("CNPJ " + ReportFormat.cnpj(cnpj), ReportTheme.BODY_MUTED)));
        }
        if (state.badge() != null) {
            Color tone = ReportTheme.color(state.badge().tone());
            Paragraph badge = new Paragraph(new Chunk(
                            "  " + state.badge().text() + "  ", ReportTheme.font(ReportTheme.BADGE_SIZE, true, tone))
                    .setBackground(ReportTheme.tint(tone, ReportTheme.BADGE_TINT), 0, 2, 0, 2));
            badge.setSpacingBefore(5);
            right.addElement(aligned(badge));
        }
        table.addCell(right);
        return table;
    }

    private static PdfPCell ruledCell() {
        PdfPCell cell = new PdfPCell();
        cell.setBorder(Rectangle.BOTTOM);
        cell.setBorderColor(ReportTheme.PRIMARY);
        cell.setBorderWidth(ReportTheme.HEADER_RULE);
        cell.setPaddingBottom(10);
        return cell;
    }

    private static Paragraph aligned(Paragraph paragraph) {
        paragraph.setAlignment(Element.ALIGN_RIGHT);
        return paragraph;
    }

    private static String footerText(ReportHeader header) {
        String text = "Gerado pelo Gesint em " + ReportFormat.dateTime(header.generatedAt());
        return header.generatedBy() == null ? text : text + " por " + header.generatedBy();
    }

    // --- Blocos ------------------------------------------------------------------------------

    private static PdfPTable section(ReportBlock.Section section) {
        PdfPTable table = new PdfPTable(1);
        table.setWidthPercentage(100);
        table.addCell(accentCell(section.title()));
        if (section.description() != null && !section.description().isBlank()) {
            PdfPCell description = new PdfPCell(new Phrase(section.description(), ReportTheme.SMALL));
            description.setBorder(Rectangle.NO_BORDER);
            description.setPaddingTop(4);
            description.setPaddingLeft(0);
            table.addCell(description);
        }
        return table;
    }

    private static PdfPTable fields(ReportBlock.Fields block) {
        float[] widths = block.widths() != null ? block.widths() : evenWidths(Math.min(block.fields().size(), 4));
        PdfPTable table = new PdfPTable(widths);
        table.setWidthPercentage(100);
        for (Field field : block.fields()) {
            PdfPCell cell = new PdfPCell();
            cell.setBorder(Rectangle.NO_BORDER);
            cell.setPaddingBottom(6);
            cell.setColspan(Math.max(1, field.span()));
            cell.addElement(new Paragraph(field.label(), ReportTheme.LABEL));
            Paragraph value = new Paragraph(ReportFormat.orDash(field.value()), ReportTheme.VALUE);
            value.setSpacingBefore(1);
            cell.addElement(value);
            table.addCell(cell);
        }
        table.getDefaultCell().setBorder(Rectangle.NO_BORDER);
        table.completeRow();
        return table;
    }

    private static PdfPTable kpis(List<Kpi> kpis) {
        int columns = Math.min(kpis.size(), MAX_KPIS_PER_ROW);
        PdfPTable table = new PdfPTable(columns);
        table.setWidthPercentage(100);
        table.getDefaultCell().setBorder(Rectangle.NO_BORDER);
        for (Kpi kpi : kpis) {
            PdfPCell cell = new PdfPCell();
            cell.setBorder(Rectangle.BOX);
            cell.setBorderColor(ReportTheme.BORDER);
            cell.setBackgroundColor(ReportTheme.SURFACE);
            cell.setPadding(7);
            cell.addElement(new Paragraph(kpi.label(), ReportTheme.LABEL));
            Paragraph value = new Paragraph(kpi.value(), ReportTheme.font(ReportTheme.KPI_VALUE_SIZE, true, kpi.tone()));
            value.setSpacingBefore(2);
            cell.addElement(value);
            table.addCell(cell);
        }
        table.completeRow();
        return table;
    }

    private static PdfPTable table(ReportBlock.Table block) {
        float[] widths = new float[block.columns().size()];
        for (int i = 0; i < widths.length; i++) {
            widths[i] = block.columns().get(i).weight();
        }
        PdfPTable table = new PdfPTable(widths);
        table.setWidthPercentage(100);
        table.setHeaderRows(1);
        for (Column column : block.columns()) {
            PdfPCell cell = new PdfPCell(new Phrase(column.label(), ReportTheme.TABLE_HEAD));
            cell.setBorder(Rectangle.BOTTOM);
            cell.setBorderColor(ReportTheme.BORDER);
            cell.setBackgroundColor(ReportTheme.SURFACE);
            cell.setPaddingTop(6);
            cell.setPaddingBottom(6);
            cell.setHorizontalAlignment(alignment(column.align()));
            table.addCell(cell);
        }
        if (block.rows().isEmpty()) {
            PdfPCell empty = new PdfPCell(new Phrase(
                    block.emptyMessage() != null ? block.emptyMessage() : "Nenhum registro no período.",
                    ReportTheme.BODY_MUTED));
            empty.setColspan(widths.length);
            empty.setBorder(Rectangle.BOTTOM);
            empty.setBorderColor(ReportTheme.BORDER);
            empty.setHorizontalAlignment(Element.ALIGN_CENTER);
            empty.setPaddingTop(12);
            empty.setPaddingBottom(12);
            table.addCell(empty);
            return table;
        }
        for (Row row : block.rows()) {
            Color background = row.shaded() ? ReportTheme.SHADED_ROW : Color.WHITE;
            for (int i = 0; i < widths.length; i++) {
                Cell cell = i < row.cells().size() ? row.cells().get(i) : Cell.of("");
                table.addCell(dataCell(cell, background, block.columns().get(i).align()));
            }
        }
        return table;
    }

    private static PdfPCell dataCell(Cell cell, Color background, ReportBlock.Align align) {
        Phrase phrase = new Phrase();
        if (cell.text() != null && !cell.text().isEmpty()) {
            phrase.add(new Chunk(cell.text(), ReportTheme.font(8, cell.bold(), cell.tone())));
        }
        if (cell.suffix() != null && !cell.suffix().isBlank()) {
            phrase.add(new Chunk((phrase.isEmpty() ? "" : "  ") + cell.suffix(), ReportTheme.SMALL));
        }
        PdfPCell pdfCell = new PdfPCell(phrase);
        pdfCell.setBorder(Rectangle.BOTTOM);
        pdfCell.setBorderColor(ReportTheme.BORDER);
        pdfCell.setBackgroundColor(background);
        pdfCell.setHorizontalAlignment(alignment(align));
        pdfCell.setPaddingTop(ReportTheme.CELL_PADDING_Y);
        pdfCell.setPaddingBottom(ReportTheme.CELL_PADDING_Y);
        return pdfCell;
    }

    private static PdfPTable cards(List<Card> cards) {
        float[] widths = new float[cards.size() * 2 - 1];
        for (int i = 0; i < widths.length; i++) {
            widths[i] = i % 2 == 0 ? 1f : 0.06f;
        }
        PdfPTable table = new PdfPTable(widths);
        table.setWidthPercentage(100);
        for (int i = 0; i < cards.size(); i++) {
            if (i > 0) {
                table.addCell(blankCell());
            }
            PdfPCell wrapper = new PdfPCell(card(cards.get(i)));
            wrapper.setBorder(Rectangle.NO_BORDER);
            wrapper.setPadding(0);
            table.addCell(wrapper);
        }
        return table;
    }

    private static PdfPTable card(Card card) {
        PdfPTable table = new PdfPTable(new float[] {1.6f, 1f});
        table.setWidthPercentage(100);
        PdfPCell head = accentCell(card.title());
        head.setColspan(2);
        table.addCell(head);
        for (CardLine line : card.lines()) {
            PdfPCell label = new PdfPCell(new Phrase(line.label(), ReportTheme.BODY));
            label.setBorder(Rectangle.BOTTOM);
            label.setBorderColor(ReportTheme.BORDER);
            label.setPadding(5);
            table.addCell(label);
            PdfPCell value = new PdfPCell(new Phrase(line.value(), ReportTheme.font(8.5f, true, line.tone())));
            value.setBorder(Rectangle.BOTTOM);
            value.setBorderColor(ReportTheme.BORDER);
            value.setHorizontalAlignment(Element.ALIGN_RIGHT);
            value.setPadding(5);
            table.addCell(value);
        }
        return table;
    }

    private static PdfPCell accentCell(String title) {
        PdfPCell head = new PdfPCell(new Phrase(title, ReportTheme.SECTION));
        head.setBorder(Rectangle.LEFT);
        head.setBorderColor(ReportTheme.PRIMARY);
        head.setBorderWidthLeft(2.5f);
        head.setBackgroundColor(ReportTheme.PRIMARY_SOFT);
        head.setPadding(6);
        return head;
    }

    private static Paragraph note(String text) {
        Paragraph note = new Paragraph(text, ReportTheme.SMALL);
        note.setLeading(9.5f);
        return note;
    }

    private static PdfPTable signatures(List<Signature> signatures) {
        float[] widths = new float[signatures.size() * 2 - 1];
        for (int i = 0; i < widths.length; i++) {
            widths[i] = i % 2 == 0 ? 1f : 0.15f;
        }
        PdfPTable table = new PdfPTable(widths);
        table.setWidthPercentage(100);
        table.setKeepTogether(true);
        for (int i = 0; i < signatures.size(); i++) {
            if (i > 0) {
                table.addCell(blankCell());
            }
            Signature signature = signatures.get(i);
            PdfPCell cell = new PdfPCell();
            cell.setBorder(Rectangle.TOP);
            cell.setBorderColor(ReportTheme.INK);
            cell.setBorderWidth(0.6f);
            cell.setPaddingTop(5);
            cell.addElement(new Paragraph(signature.role(), ReportTheme.VALUE));
            if (signature.text() != null) {
                cell.addElement(new Paragraph(signature.text(), ReportTheme.SMALL));
            }
            table.addCell(cell);
        }
        return table;
    }

    // --- Utilitarios -------------------------------------------------------------------------

    private static PdfPCell blankCell() {
        PdfPCell cell = new PdfPCell();
        cell.setBorder(Rectangle.NO_BORDER);
        return cell;
    }

    private static Paragraph gap(float height) {
        Paragraph paragraph = new Paragraph(" ", ReportTheme.font(2, false, ReportTheme.INK));
        paragraph.setSpacingAfter(height);
        return paragraph;
    }

    private static float[] evenWidths(int count) {
        float[] widths = new float[Math.max(count, 1)];
        java.util.Arrays.fill(widths, 1f);
        return widths;
    }

    private static int alignment(ReportBlock.Align align) {
        return switch (align == null ? ReportBlock.Align.LEFT : align) {
            case CENTER -> Element.ALIGN_CENTER;
            case RIGHT -> Element.ALIGN_RIGHT;
            case LEFT -> Element.ALIGN_LEFT;
        };
    }

    /** Estado do cabecalho; muda quando o documento junta pessoas/empregadores diferentes. */
    private record HeaderState(String subtitle, Badge badge, Company company) {
        HeaderState apply(ReportBlock.HeaderChange change) {
            return new HeaderState(change.subtitle(), change.badge(), change.company());
        }
    }

    /** Rodape fixo: origem do documento a esquerda, "Pagina X de Y" a direita. */
    private static final class Footer extends PdfPageEventHelper {
        private static final float TOTAL_WIDTH = 24;
        private final String text;
        private PdfTemplate total;
        private BaseFont baseFont;

        private Footer(String text) {
            this.text = text;
        }

        @Override
        public void onOpenDocument(PdfWriter writer, Document document) {
            total = writer.getDirectContent().createTemplate(TOTAL_WIDTH, 10);
            baseFont = ReportTheme.SMALL.getCalculatedBaseFont(false);
        }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            PdfContentByte canvas = writer.getDirectContent();
            float y = document.bottom() - 18;
            Font font = ReportTheme.SMALL;
            ColumnText.showTextAligned(canvas, Element.ALIGN_LEFT, new Phrase(text, font), document.left(), y, 0);
            String page = "Página " + writer.getPageNumber() + " de ";
            float pageWidth = baseFont.getWidthPoint(page, font.getSize());
            float x = document.right() - TOTAL_WIDTH - pageWidth;
            ColumnText.showTextAligned(canvas, Element.ALIGN_LEFT, new Phrase(page, font), x, y, 0);
            canvas.addTemplate(total, x + pageWidth, y);
        }

        @Override
        public void onCloseDocument(PdfWriter writer, Document document) {
            total.beginText();
            total.setFontAndSize(baseFont, ReportTheme.SMALL.getSize());
            total.setColorFill(ReportTheme.MUTED);
            total.showText(String.valueOf(writer.getPageNumber() - 1));
            total.endText();
        }
    }
}
