package br.com.gesint.core.report;

/** Tom semantico de um texto do relatorio. A cor real fica so em {@link ReportTheme}. */
public enum ReportTone {
    DEFAULT,
    MUTED,
    PRIMARY,
    SUCCESS,
    WARNING,
    ERROR,
    INFO;

    /** Saldo em minutos: positivo verde, negativo vermelho, zero neutro. */
    public static ReportTone forBalance(long minutes) {
        return minutes > 0 ? SUCCESS : minutes < 0 ? ERROR : DEFAULT;
    }

    /** Contador de ocorrencias: zero e verde (nada a tratar), acima de zero chama atencao. */
    public static ReportTone forCount(long count, ReportTone whenPositive) {
        return count == 0 ? SUCCESS : whenPositive;
    }
}
