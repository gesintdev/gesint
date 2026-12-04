package br.com.gesint.modules.root.assistant.skill;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.EnumSet;

import org.junit.jupiter.api.Test;

import br.com.gesint.modules.gp.attendance.domain.AttendanceAlertEnum;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayEvaluation;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayStatusEnum;

class AttendanceDayNarratorTest {

    private static final LocalDate DAY = LocalDate.of(2026, 12, 2);

    @Test
    void explainsADifferenceInsideTheTolerance() {
        AttendanceDayEvaluation day = AttendanceDayEvaluation.builder()
                .date(DAY)
                .status(AttendanceDayStatusEnum.OK)
                .expectedMinutes(480)
                .workedMinutes(488)
                .build();

        assertThat(AttendanceDayNarrator.explain(day, 10))
                .isEqualTo("Jornada completa: 08h08 trabalhadas de 08h00 previstas. "
                        + "A diferença de 8 min ficou dentro da tolerância de 10 min e não gerou saldo.");
    }

    @Test
    void explainsTheBankDebitAndTheLateArrival() {
        AttendanceDayEvaluation day = AttendanceDayEvaluation.builder()
                .date(DAY)
                .status(AttendanceDayStatusEnum.OK)
                .clockIn(LocalTime.of(8, 25))
                .breakStart(LocalTime.of(12, 0))
                .breakEnd(LocalTime.of(13, 0))
                .clockOut(LocalTime.of(17, 0))
                .scheduledStart(LocalTime.of(8, 0))
                .expectedMinutes(480)
                .workedMinutes(455)
                .breakMinutes(60)
                .hourBankMinutes(-25)
                .lateMinutes(25)
                .alerts(EnumSet.of(AttendanceAlertEnum.LATE_ARRIVAL))
                .build();

        assertThat(AttendanceDayNarrator.explain(day, 10))
                .isEqualTo("Jornada completa: 07h35 trabalhadas de 08h00 previstas. "
                        + "Gerou débito de 00h25 no banco de horas.");
        assertThat(AttendanceDayNarrator.punches(day))
                .isEqualTo("Entrada 08:25 · Intervalo 12:00–13:00 · Fim do expediente 17:00");
        assertThat(AttendanceDayNarrator.alerts(day))
                .containsExactly("Atraso de 25 min (entrada 08:25, escala 08:00)");
    }

    @Test
    void namesWhatIsMissingOnAnIncompleteDay() {
        AttendanceDayEvaluation day = AttendanceDayEvaluation.builder()
                .date(DAY)
                .status(AttendanceDayStatusEnum.INCOMPLETE)
                .clockIn(LocalTime.of(8, 0))
                .breakStart(LocalTime.of(12, 0))
                .expectedMinutes(480)
                .build();

        assertThat(AttendanceDayNarrator.explain(day, 10))
                .startsWith("Falta o retorno do intervalo e o fim do expediente.");
        assertThat(AttendanceDayNarrator.isNotable(day)).isTrue();
    }

    @Test
    void leaveDaysDoNotTouchTheBalance() {
        AttendanceDayEvaluation day = AttendanceDayEvaluation.builder()
                .date(DAY)
                .status(AttendanceDayStatusEnum.LEAVE)
                .build();

        assertThat(AttendanceDayNarrator.balance(day)).isEmpty();
        assertThat(AttendanceDayNarrator.isNotable(day)).isFalse();
        assertThat(AttendanceDayNarrator.dayLabel(DAY)).isEqualTo("02/12 (qua)");
    }
}
