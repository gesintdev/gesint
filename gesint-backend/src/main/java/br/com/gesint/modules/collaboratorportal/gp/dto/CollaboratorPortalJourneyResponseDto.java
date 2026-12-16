package br.com.gesint.modules.collaboratorportal.gp.dto;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import lombok.Builder;
import lombok.Getter;

import br.com.gesint.modules.dp.organization.workschedule.entity.WeekDayEnum;

/** Minha jornada no portal: escala, proximos feriados e os meses ja encerrados. */
@Getter
@Builder
public class CollaboratorPortalJourneyResponseDto {

    private final String workScheduleName;
    private final boolean hourBankEnabled;
    private final List<ScheduleDay> scheduleDays;
    private final List<Holiday> holidays;
    private final List<MonthTotals> months;

    /** Um dia da escala. Periodos vazios: folga. */
    @Getter
    @Builder
    public static class ScheduleDay {
        private final WeekDayEnum dayOfWeek;
        private final LocalTime period1Start;
        private final LocalTime period1End;
        private final LocalTime period2Start;
        private final LocalTime period2End;
    }

    @Getter
    @Builder
    public static class Holiday {
        private final LocalDate date;
        private final String name;
    }

    /** Totais de um mes encerrado, apurados pelo mesmo calculo do espelho de ponto. */
    @Getter
    @Builder
    public static class MonthTotals {
        private final LocalDate month;
        private final int expectedMinutes;
        private final int workedMinutes;
        private final int hourBankMinutes;
        private final int unjustifiedAbsences;
    }
}
