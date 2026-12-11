package br.com.gesint.modules.gp.timesheet.pdf;

import java.util.ArrayList;
import java.util.List;

import br.com.gesint.core.report.ReportBlock;
import br.com.gesint.core.report.ReportBlock.Card;
import br.com.gesint.core.report.ReportBlock.CardLine;
import br.com.gesint.core.report.ReportBlock.Cell;
import br.com.gesint.core.report.ReportBlock.Column;
import br.com.gesint.core.report.ReportBlock.Field;
import br.com.gesint.core.report.ReportBlock.Kpi;
import br.com.gesint.core.report.ReportBlock.Row;
import br.com.gesint.core.report.ReportBlock.Signature;
import br.com.gesint.core.report.ReportDocument;
import br.com.gesint.core.report.ReportFormat;
import br.com.gesint.core.report.ReportTone;
import br.com.gesint.modules.gp.attendance.domain.AttendanceAlertEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayLabels;
import br.com.gesint.modules.gp.attendance.domain.AttendanceTimeFormat;
import br.com.gesint.modules.gp.attendance.dto.AttendanceDayResponseDto;
import br.com.gesint.modules.gp.timesheet.dto.TimesheetResponseDto;

/**
 * Conteudo do espelho de ponto. Le so o que a apuracao ja calculou; o desenho e o da casca padrao
 * ({@link br.com.gesint.core.report.PdfReportRenderer}).
 */
public final class TimesheetDocumentBuilder {

    public static final String TITLE = "Espelho de ponto";

    private static final String NOTE = "Saldo do dia = horas trabalhadas menos a jornada prevista na escala. Variações "
            + "de até 10 minutos no dia não entram no saldo (CLT, art. 58, § 1º). Dias de férias, afastamento e "
            + "atestado contam como jornada cumprida.";

    private TimesheetDocumentBuilder() {}

    /** Espelho de um colaborador. */
    public static ReportDocument build(TimesheetResponseDto.Detail detail, TimesheetCompanyInfo company) {
        TimesheetCompanyInfo info = company != null ? company : TimesheetCompanyInfo.empty();
        ReportBlock.Badge badge = badge(detail);
        ReportDocument document = ReportDocument.titled(TITLE)
                .subtitle(ReportFormat.period(detail.getPeriodStart(), detail.getPeriodEnd()))
                .badge(badge.text(), badge.tone())
                .company(info.companyName(), info.companyCnpj());
        return appendBody(document, detail, info);
    }

    /** Varios espelhos no mesmo arquivo, um por pagina, cada um com o proprio cabecalho. */
    public static ReportDocument batch(List<TimesheetResponseDto.Detail> details, List<TimesheetCompanyInfo> companies) {
        if (details.isEmpty()) {
            return ReportDocument.titled(TITLE).note("Nenhum colaborador com apuração no período.");
        }
        ReportDocument document = build(details.get(0), companies.get(0));
        for (int i = 1; i < details.size(); i++) {
            TimesheetResponseDto.Detail detail = details.get(i);
            TimesheetCompanyInfo info = companies.get(i) != null ? companies.get(i) : TimesheetCompanyInfo.empty();
            document.headerChange(
                    ReportFormat.period(detail.getPeriodStart(), detail.getPeriodEnd()),
                    badge(detail),
                    info.companyName() == null && info.companyCnpj() == null
                            ? null
                            : new ReportBlock.Company(info.companyName(), info.companyCnpj()));
            document.pageBreak();
            appendBody(document, detail, info);
        }
        return document;
    }

    private static ReportDocument appendBody(
            ReportDocument document, TimesheetResponseDto.Detail detail, TimesheetCompanyInfo info) {
        return document
                .fields(
                        new float[] {2.2f, 1f, 1.2f, 1.6f},
                        Field.of("Colaborador", detail.getCollaboratorName()),
                        Field.of("Matrícula", detail.getCollaboratorCode() != null ? String.valueOf(detail.getCollaboratorCode()) : null),
                        Field.of("CPF", ReportFormat.cpf(info.collaboratorCpf())),
                        Field.of("Admissão", detail.getAdmissionDate() != null ? ReportFormat.date(detail.getAdmissionDate()) : null),
                        Field.of("Cargo", detail.getJobTitle()),
                        Field.of("Departamento", detail.getDepartmentName()),
                        new Field("Escala de trabalho", detail.getWorkScheduleName(), 2))
                .kpis(kpis(detail))
                .table(columns(), rows(detail), "Nenhum dia no período.")
                .cards(cards(detail))
                .note(NOTE)
                .signatures(
                        new Signature("Colaborador", "Declaro que as marcações acima correspondem à minha jornada."),
                        new Signature("Responsável pela empresa", "Conferido e aprovado."));
    }

    private static ReportBlock.Badge badge(TimesheetResponseDto.Detail detail) {
        boolean closed = "CLOSED".equals(detail.getClosingStatus());
        return closed && detail.getClosedAt() != null
                ? new ReportBlock.Badge("Fechado em " + ReportFormat.dateTime(detail.getClosedAt()), ReportTone.SUCCESS)
                : new ReportBlock.Badge("Prévia: período aberto para ajustes", ReportTone.WARNING);
    }

    private static List<Kpi> kpis(TimesheetResponseDto.Detail detail) {
        List<Kpi> kpis = new ArrayList<>();
        kpis.add(Kpi.of("Jornada prevista", AttendanceTimeFormat.duration(detail.getExpectedMinutes())));
        kpis.add(Kpi.of("Horas trabalhadas", AttendanceTimeFormat.duration(detail.getWorkedMinutes())));
        if (detail.isOvertimeEnabled()) {
            kpis.add(Kpi.of("Horas extras", AttendanceTimeFormat.duration(detail.getOvertimeMinutes())));
        }
        if (detail.isHourBankEnabled()) {
            kpis.add(new Kpi("Banco no período", AttendanceTimeFormat.signed(detail.getHourBankMinutes()),
                    ReportTone.forBalance(detail.getHourBankMinutes())));
            kpis.add(new Kpi("Saldo do banco", AttendanceTimeFormat.signed(detail.getTotalBalanceMinutes()),
                    ReportTone.forBalance(detail.getTotalBalanceMinutes())));
        }
        kpis.add(new Kpi("Pendências", detail.getPendingCount() == 0 ? "Nenhuma" : String.valueOf(detail.getPendingCount()),
                ReportTone.forCount(detail.getPendingCount(), ReportTone.WARNING)));
        return kpis;
    }

    private static List<Column> columns() {
        return List.of(
                Column.left("Data", 0.9f),
                Column.left("Dia", 0.6f),
                Column.center("Entrada", 0.75f),
                Column.center("Intervalo", 1.35f),
                Column.center("Saída", 0.75f),
                Column.center("Previsto", 0.85f),
                Column.center("Trabalhado", 0.95f),
                Column.center("Saldo", 0.85f),
                Column.left("Situação", 1.9f));
    }

    private static List<Row> rows(TimesheetResponseDto.Detail detail) {
        List<Row> rows = new ArrayList<>();
        for (AttendanceDayResponseDto day : detail.getDays()) {
            int balance = day.getHourBankMinutes() + day.getOvertimeMinutes() - day.getDebitMinutes();
            String interval = day.getBreakStart() != null || day.getBreakEnd() != null
                    ? AttendanceTimeFormat.clock(day.getBreakStart()) + " – " + AttendanceTimeFormat.clock(day.getBreakEnd())
                    : "";
            String situation = AttendanceDayLabels.situation(
                    day.getStatus(), day.getWorkedMinutes(), day.getOccurrenceType(), day.getOccurrenceOrigin());
            List<Cell> cells = List.of(
                    Cell.of(ReportFormat.day(day.getDate())),
                    Cell.muted(ReportFormat.weekday(day.getDate())),
                    Cell.of(AttendanceTimeFormat.clock(day.getClockIn())),
                    Cell.of(interval),
                    Cell.of(AttendanceTimeFormat.clock(day.getClockOut())),
                    Cell.muted(day.getExpectedMinutes() > 0 ? AttendanceTimeFormat.duration(day.getExpectedMinutes()) : ""),
                    Cell.of(day.getWorkedMinutes() > 0 ? AttendanceTimeFormat.duration(day.getWorkedMinutes()) : ""),
                    Cell.strong(balance != 0 ? AttendanceTimeFormat.signed(balance) : "", ReportTone.forBalance(balance)),
                    Cell.strong(situation, AttendanceDayLabels.situationTone(day.getStatus(), day.getWorkedMinutes()))
                            .withSuffix(AttendanceDayLabels.alerts(day.getAlerts(), day.getLateMinutes(), day.getEarlyLeaveMinutes())));
            rows.add(new Row(cells, AttendanceDayLabels.isRest(day.getStatus())));
        }
        return rows;
    }

    private static Card[] cards(TimesheetResponseDto.Detail detail) {
        Card limits = new Card("Limites da CLT no período", List.of(
                CardLine.of("Dias acima de 10 horas", count(detail, AttendanceAlertEnum.OVER_10_HOURS)),
                CardLine.of("Dias sem intervalo", count(detail, AttendanceAlertEnum.NO_BREAK)),
                CardLine.of("Intervalo menor que 1 hora", count(detail, AttendanceAlertEnum.SHORT_BREAK)),
                CardLine.of("Descanso menor que 11 horas", count(detail, AttendanceAlertEnum.SHORT_INTERJOURNEY)),
                CardLine.of("Atrasos", count(detail, AttendanceAlertEnum.LATE_ARRIVAL))));
        if (!detail.isHourBankEnabled()) {
            return new Card[] {limits};
        }
        Card bank = new Card("Banco de horas", List.of(
                new CardLine("Saldo anterior", AttendanceTimeFormat.signed(detail.getPreviousBalanceMinutes()),
                        ReportTone.forBalance(detail.getPreviousBalanceMinutes())),
                new CardLine("Gerado no período", AttendanceTimeFormat.signed(detail.getHourBankMinutes()),
                        ReportTone.forBalance(detail.getHourBankMinutes())),
                new CardLine("Saldo final", AttendanceTimeFormat.signed(detail.getTotalBalanceMinutes()),
                        ReportTone.forBalance(detail.getTotalBalanceMinutes()))));
        return new Card[] {bank, limits};
    }

    private static String count(TimesheetResponseDto.Detail detail, AttendanceAlertEnum alert) {
        long count = detail.getDays().stream().filter(day -> day.getAlerts().contains(alert.name())).count();
        return count == 0 ? "Nenhum" : String.valueOf(count);
    }
}
