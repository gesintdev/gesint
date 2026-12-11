package br.com.gesint.core.report;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import br.com.gesint.core.report.ReportBlock.Badge;
import br.com.gesint.core.report.ReportBlock.Card;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Company;
import br.com.gesint.core.report.ReportBlock.Field;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.ReportBlock.Signature;

/**
 * Conteudo de um relatorio, montado em blocos. Exemplo:
 *
 * <pre>
 * ReportDocument.titled("Horas extras")
 *         .subtitle("01/12/2026 a 31/12/2026")
 *         .kpis(Kpi.of("Total", "12h30"))
 *         .table(columns, rows, "Nenhuma hora extra no periodo.");
 * </pre>
 */
public final class ReportDocument {

    private final String title;
    private String subtitle;
    private Badge badge;
    private Company company;
    private boolean landscape;
    private final List<ReportBlock> blocks = new ArrayList<>();

    private ReportDocument(String title) {
        this.title = title;
    }

    public static ReportDocument titled(String title) {
        return new ReportDocument(title);
    }

    public ReportDocument subtitle(String value) {
        this.subtitle = value;
        return this;
    }

    public ReportDocument badge(String text, ReportTone tone) {
        this.badge = text == null ? null : new Badge(text, tone);
        return this;
    }

    /** Empregador no cabecalho; sem isto vale a empresa principal do cliente. */
    public ReportDocument company(String name, String cnpj) {
        this.company = name == null && cnpj == null ? null : new Company(name, cnpj);
        return this;
    }

    /** Paisagem para tabelas largas. */
    public ReportDocument landscape() {
        this.landscape = true;
        return this;
    }

    public ReportDocument section(String sectionTitle, String description) {
        return add(new ReportBlock.Section(sectionTitle, description));
    }

    public ReportDocument fields(float[] widths, Field... fields) {
        return add(new ReportBlock.Fields(Arrays.asList(fields), widths));
    }

    public ReportDocument kpis(Kpi... kpis) {
        return kpis(Arrays.asList(kpis));
    }

    public ReportDocument kpis(List<Kpi> kpis) {
        return kpis.isEmpty() ? this : add(new ReportBlock.Kpis(List.copyOf(kpis)));
    }

    public ReportDocument table(List<Column> columns, List<Row> rows, String emptyMessage) {
        return add(new ReportBlock.Table(List.copyOf(columns), List.copyOf(rows), emptyMessage));
    }

    public ReportDocument cards(Card... cards) {
        return add(new ReportBlock.Cards(Arrays.asList(cards)));
    }

    public ReportDocument note(String text) {
        return add(new ReportBlock.Note(text));
    }

    public ReportDocument signatures(Signature... signatures) {
        return add(new ReportBlock.Signatures(Arrays.asList(signatures)));
    }

    public ReportDocument pageBreak() {
        return add(new ReportBlock.PageBreak());
    }

    /** Troca subtitulo/selo/empregador a partir da proxima pagina (documentos juntados). */
    public ReportDocument headerChange(String newSubtitle, Badge newBadge, Company newCompany) {
        return add(new ReportBlock.HeaderChange(newSubtitle, newBadge, newCompany));
    }

    /** Junta os blocos de outro documento (ex.: espelhos de varios colaboradores). */
    public ReportDocument append(ReportDocument other) {
        blocks.addAll(other.blocks);
        return this;
    }

    public ReportDocument add(ReportBlock block) {
        blocks.add(block);
        return this;
    }

    public String title() {
        return title;
    }

    public String subtitle() {
        return subtitle;
    }

    public Badge badge() {
        return badge;
    }

    public Company company() {
        return company;
    }

    public boolean isLandscape() {
        return landscape;
    }

    public List<ReportBlock> blocks() {
        return List.copyOf(blocks);
    }
}
