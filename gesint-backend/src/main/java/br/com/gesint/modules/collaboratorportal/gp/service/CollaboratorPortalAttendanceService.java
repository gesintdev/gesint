package br.com.gesint.modules.collaboratorportal.gp.service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.util.BrazilianBusinessCalendar;
import br.com.gesint.modules.collaboratorportal.exception.CollaboratorPortalException;
import br.com.gesint.modules.collaboratorportal.gp.dto.CollaboratorPortalJourneyResponseDto;
import br.com.gesint.modules.collaboratorportal.service.CollaboratorPortalEmploymentService;
import br.com.gesint.modules.dp.organization.workschedule.entity.WorkSchedule;
import br.com.gesint.modules.dp.organization.workschedule.entity.WorkScheduleDay;
import br.com.gesint.modules.dp.organization.workschedule.repository.WorkScheduleRepository;
import br.com.gesint.modules.gp.attendance.domain.AttendanceDayStatusEnum;
import br.com.gesint.modules.gp.attendance.dto.AttendanceDayResponseDto;
import br.com.gesint.modules.gp.attendance.service.AttendanceEvaluationService;
import br.com.gesint.modules.gp.hourbank.dto.HourBankResponseDto;
import br.com.gesint.modules.gp.hourbank.service.IHourBankService;
import br.com.gesint.modules.gp.timesheet.dto.TimesheetResponseDto;
import br.com.gesint.modules.gp.timesheet.service.ITimesheetService;

/**
 * Ponto no Portal do Colaborador (plano, §4.1 item 2): as rotas do RH exigem permissao, entao o portal chama
 * os mesmos services com o colaborador do token. O calculo nao e copiado.
 */
@Service
public class CollaboratorPortalAttendanceService {

    /** Maior periodo consultado de uma vez (dois meses cheios). */
    static final long MAX_PERIOD_DAYS = 62;
    private static final int CLOSED_MONTHS = 3;
    private static final int HOLIDAY_HORIZON_DAYS = 120;

    private final ITimesheetService timesheetService;
    private final IHourBankService hourBankService;
    private final AttendanceEvaluationService evaluationService;
    private final CollaboratorPortalEmploymentService employmentService;
    private final WorkScheduleRepository workScheduleRepository;

    public CollaboratorPortalAttendanceService(
            ITimesheetService timesheetService,
            IHourBankService hourBankService,
            AttendanceEvaluationService evaluationService,
            CollaboratorPortalEmploymentService employmentService,
            WorkScheduleRepository workScheduleRepository) {
        this.timesheetService = timesheetService;
        this.hourBankService = hourBankService;
        this.evaluationService = evaluationService;
        this.employmentService = employmentService;
        this.workScheduleRepository = workScheduleRepository;
    }

    /**
     * Espelho de ponto do periodo (padrao: mes atual), o mesmo que o RH ve. Sem admissao concluida o
     * colaborador ainda nao entra na apuracao: o portal mostra o periodo vazio.
     */
    @Transactional(readOnly = true)
    public TimesheetResponseDto.Detail timesheet(UUID collaboratorId, LocalDate from, LocalDate to) {
        LocalDate[] period = period(from, to, evaluationService.today().withDayOfMonth(1), endOfMonth(evaluationService.today()));
        return timesheetService.details(period[0], period[1], List.of(collaboratorId)).stream()
                .findFirst()
                .orElseGet(() -> TimesheetResponseDto.Detail.builder()
                        .collaboratorId(collaboratorId)
                        .periodStart(period[0])
                        .periodEnd(period[1])
                        .closingStatus("OPEN")
                        .hourBankEnabled(evaluationService.settings().isHourBankEnabled())
                        .days(List.of())
                        .build());
    }

    /** Extrato do banco de horas do periodo (padrao: do inicio do mes ate hoje). */
    @Transactional(readOnly = true)
    public HourBankResponseDto.Statement hourBank(UUID collaboratorId, LocalDate from, LocalDate to) {
        LocalDate today = evaluationService.today();
        LocalDate[] period = period(from, to, today.withDayOfMonth(1), today);
        return hourBankService.statementInternal(collaboratorId, period[0], period[1]);
    }

    @Transactional(readOnly = true)
    public CollaboratorPortalJourneyResponseDto journey(UUID collaboratorId) {
        LocalDate today = evaluationService.today();
        WorkSchedule schedule = employmentService.currentAdmission(collaboratorId)
                .filter(admission -> admission.getWorkScheduleId() != null)
                .flatMap(admission -> workScheduleRepository.findByIdWithDays(admission.getWorkScheduleId(), StatusEnum.DELETED))
                .orElse(null);
        return CollaboratorPortalJourneyResponseDto.builder()
                .workScheduleName(schedule != null ? schedule.getName() : null)
                .hourBankEnabled(evaluationService.settings().isHourBankEnabled())
                .scheduleDays(scheduleDays(schedule))
                .holidays(upcomingHolidays(today))
                .months(closedMonths(collaboratorId, today))
                .build();
    }

    private static List<CollaboratorPortalJourneyResponseDto.ScheduleDay> scheduleDays(WorkSchedule schedule) {
        if (schedule == null || schedule.getDays() == null) {
            return List.of();
        }
        return schedule.getDays().stream()
                .sorted(Comparator.comparing(WorkScheduleDay::getDayOfWeek))
                .map(day -> CollaboratorPortalJourneyResponseDto.ScheduleDay.builder()
                        .dayOfWeek(day.getDayOfWeek())
                        .period1Start(day.getPeriod1Start())
                        .period1End(day.getPeriod1End())
                        .period2Start(day.getPeriod2Start())
                        .period2End(day.getPeriod2End())
                        .build())
                .toList();
    }

    private static List<CollaboratorPortalJourneyResponseDto.Holiday> upcomingHolidays(LocalDate today) {
        LocalDate limit = today.plusDays(HOLIDAY_HORIZON_DAYS);
        List<CollaboratorPortalJourneyResponseDto.Holiday> holidays = new ArrayList<>();
        for (int year = today.getYear(); year <= limit.getYear(); year++) {
            BrazilianBusinessCalendar.nationalHolidayNames(year).forEach((date, name) -> {
                if (!date.isBefore(today) && !date.isAfter(limit)) {
                    holidays.add(CollaboratorPortalJourneyResponseDto.Holiday.builder().date(date).name(name).build());
                }
            });
        }
        return holidays;
    }

    /** Os ultimos meses inteiros numa unica apuracao, somados mes a mes. */
    private List<CollaboratorPortalJourneyResponseDto.MonthTotals> closedMonths(UUID collaboratorId, LocalDate today) {
        LocalDate start = today.withDayOfMonth(1).minusMonths(CLOSED_MONTHS);
        LocalDate end = today.withDayOfMonth(1).minusDays(1);
        List<AttendanceDayResponseDto> days = timesheetService.details(start, end, List.of(collaboratorId)).stream()
                .findFirst()
                .map(TimesheetResponseDto.Detail::getDays)
                .orElse(List.of());
        Map<LocalDate, int[]> totals = new LinkedHashMap<>();
        for (LocalDate month = end.withDayOfMonth(1); !month.isBefore(start); month = month.minusMonths(1)) {
            totals.put(month, new int[4]);
        }
        for (AttendanceDayResponseDto day : days) {
            if (AttendanceDayStatusEnum.NOT_EMPLOYED.name().equals(day.getStatus())) {
                continue;
            }
            int[] sums = totals.get(day.getDate().withDayOfMonth(1));
            if (sums == null) {
                continue;
            }
            sums[0] += day.getExpectedMinutes();
            sums[1] += day.getWorkedMinutes();
            sums[2] += day.getHourBankMinutes();
            if (AttendanceDayStatusEnum.UNJUSTIFIED_ABSENCE.name().equals(day.getStatus())) {
                sums[3]++;
            }
        }
        return totals.entrySet().stream()
                .filter(entry -> entry.getValue()[0] > 0 || entry.getValue()[1] > 0)
                .map(entry -> CollaboratorPortalJourneyResponseDto.MonthTotals.builder()
                        .month(entry.getKey())
                        .expectedMinutes(entry.getValue()[0])
                        .workedMinutes(entry.getValue()[1])
                        .hourBankMinutes(entry.getValue()[2])
                        .unjustifiedAbsences(entry.getValue()[3])
                        .build())
                .toList();
    }

    private static LocalDate endOfMonth(LocalDate date) {
        return date.withDayOfMonth(date.lengthOfMonth());
    }

    static LocalDate[] period(LocalDate from, LocalDate to, LocalDate defaultFrom, LocalDate defaultTo) {
        LocalDate start = from != null ? from : defaultFrom;
        LocalDate end = to != null ? to : defaultTo;
        if (start.isAfter(end)) {
            LocalDate swap = start;
            start = end;
            end = swap;
        }
        if (ChronoUnit.DAYS.between(start, end) > MAX_PERIOD_DAYS) {
            throw CollaboratorPortalException.periodTooLong();
        }
        return new LocalDate[] {start, end};
    }
}
