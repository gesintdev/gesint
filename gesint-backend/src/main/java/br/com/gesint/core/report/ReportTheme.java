package br.com.gesint.core.report;

import java.awt.Color;

import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;

/**
 * Casca visual unica dos relatorios PDF do Gesint (modelo do espelho de ponto): paleta da marca,
 * tipografia e medidas. Para mudar a cara de todos os relatorios, altere so aqui.
 */
public final class ReportTheme {

    // Paleta da marca (mesmos tons dos tokens --gesint-* do frontend).
    public static final Color PRIMARY = new Color(0, 123, 255);
    public static final Color PRIMARY_SOFT = new Color(232, 242, 255);
    public static final Color INK = new Color(30, 41, 59);
    public static final Color MUTED = new Color(100, 116, 139);
    public static final Color BORDER = new Color(226, 232, 240);
    public static final Color SURFACE = new Color(248, 250, 252);
    public static final Color SHADED_ROW = new Color(244, 246, 249);
    public static final Color SUCCESS = new Color(22, 163, 74);
    public static final Color WARNING = new Color(217, 119, 6);
    public static final Color ERROR = new Color(220, 38, 38);
    public static final Color INFO = new Color(45, 168, 247);

    // Tipografia.
    public static final Font TITLE = font(17, true, INK);
    public static final Font SUBTITLE = font(9.5f, false, MUTED);
    public static final Font LABEL = font(7, false, MUTED);
    public static final Font VALUE = font(9, true, INK);
    public static final Font BODY = font(8, false, INK);
    public static final Font BODY_MUTED = font(8, false, MUTED);
    public static final Font TABLE_HEAD = font(7, true, MUTED);
    public static final Font SECTION = font(9.5f, true, INK);
    public static final Font SMALL = font(7, false, MUTED);

    // Medidas (pt).
    public static final float PAGE_MARGIN = 30;
    public static final float PAGE_MARGIN_BOTTOM = 40;
    public static final float HEADER_RULE = 2f;
    public static final float CELL_PADDING_Y = 4.5f;
    public static final float BLOCK_GAP = 10;
    public static final float KPI_VALUE_SIZE = 13;
    public static final float BADGE_SIZE = 7.5f;
    public static final float BADGE_TINT = 0.12f;

    private ReportTheme() {}

    public static Color color(ReportTone tone) {
        return switch (tone == null ? ReportTone.DEFAULT : tone) {
            case MUTED -> MUTED;
            case PRIMARY -> PRIMARY;
            case SUCCESS -> SUCCESS;
            case WARNING -> WARNING;
            case ERROR -> ERROR;
            case INFO -> INFO;
            case DEFAULT -> INK;
        };
    }

    public static Font font(float size, boolean bold, Color color) {
        Font font = FontFactory.getFont(bold ? FontFactory.HELVETICA_BOLD : FontFactory.HELVETICA, size);
        font.setColor(color);
        return font;
    }

    public static Font font(float size, boolean bold, ReportTone tone) {
        return font(size, bold, color(tone));
    }

    /** Fundo claro do tom (selos e destaques), sem transparencia no PDF. */
    public static Color tint(Color color, float alpha) {
        int r = Math.round(255 - (255 - color.getRed()) * alpha);
        int g = Math.round(255 - (255 - color.getGreen()) * alpha);
        int b = Math.round(255 - (255 - color.getBlue()) * alpha);
        return new Color(r, g, b);
    }
}
