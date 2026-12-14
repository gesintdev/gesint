import "server-only";

import {redirect} from "next/navigation";
import {connection} from "next/server";
import {cache} from "react";

import type {
    ClockContext,
    ConnectedDevice,
    DocumentGroup,
    Holiday,
    HourBankEntry,
    MonthHistory,
    MonthSummary,
    PortalCollaborator,
    PortalRequest,
    RequestStatus,
    RequestType,
    ScheduleDay,
    TimesheetDay,
    TimesheetStatus,
    TodayPunch,
    TodaySchedule,
} from "@/collaborator-portal/types";
import {links} from "@/lib/links";
import {PortalApiError, portalFetch} from "@/server/collaborator-portal/backend";

/**
 * Fonte de dados das telas do Portal do Colaborador: chama o gesint-backend com a sessão do colaborador
 * (cookies) e entrega os tipos de `types.ts`. Regras e cálculos ficam no backend
 * (ver docs/modulos/portal-do-colaborador.md); aqui só há tradução para a tela.
 */

const PORTAL = "/api/v1/collaborator-portal";
const ATTENDANCE = "/api/v1/attendance-records";
const ZONE = "America/Sao_Paulo";

// ---------------------------------------------------------------------------------------------------------
// Respostas do backend (só os campos usados)

type ProfileResponse = {
    name: string;
    socialName: string | null;
    cpf: string | null;
    birthDate: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    companyName: string | null;
    companyCode: string | null;
    branchName: string | null;
    jobTitle: string | null;
    departmentName: string | null;
    admissionDate: string | null;
    workScheduleName: string | null;
    collaboratorCode: string | null;
    vacation: {entitledDays: number; concessiveEnd: string; status: string} | null;
};

type AttendanceRecordResponse = {
    workDate: string;
    clockIn: string | null;
    breakStart: string | null;
    breakEnd: string | null;
    clockOut: string | null;
};

type ClockContextResponse = {
    requirePhoto: boolean;
    requireLocation: boolean;
    todayRecord: AttendanceRecordResponse | null;
};

type WeekDay = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";

type JourneyResponse = {
    workScheduleName: string | null;
    hourBankEnabled: boolean;
    scheduleDays: {dayOfWeek: WeekDay; period1Start: string | null; period1End: string | null; period2Start: string | null; period2End: string | null}[];
    holidays: {date: string; name: string}[];
    months: {month: string; expectedMinutes: number; workedMinutes: number; hourBankMinutes: number; unjustifiedAbsences: number}[];
};

type TimesheetDayResponse = {
    date: string;
    status: string;
    clockIn: string | null;
    breakStart: string | null;
    breakEnd: string | null;
    clockOut: string | null;
    scheduledStart: string | null;
    scheduledEnd: string | null;
    expectedMinutes: number;
    workedMinutes: number;
    overtimeMinutes: number;
    hourBankMinutes: number;
    debitMinutes: number;
    alerts: string[] | null;
};

type TimesheetResponse = {
    hourBankEnabled: boolean;
    expectedMinutes: number;
    workedMinutes: number;
    totalBalanceMinutes: number;
    days: TimesheetDayResponse[];
};

type HourBankResponse = {
    previousBalanceMinutes: number;
    totalBalanceMinutes: number;
    lines: {date: string; status: string; hourBankMinutes: number}[];
};

type SubmissionResponse = {
    id: string;
    workDate: string;
    requestType: RequestType;
    requestStatus: RequestStatus;
    clockIn: string | null;
    breakStart: string | null;
    breakEnd: string | null;
    clockOut: string | null;
    notes: string | null;
    reviewReason: string | null;
    submittedAt: string | null;
    createdAt: string;
};

type DocumentResponse = {
    id: string;
    kind: "PAYSLIP" | "CONTRACT" | "ADMISSION_DOCUMENT";
    title: string;
    referenceDate: string | null;
    contentType: string | null;
    availableAt: string | null;
};

type SessionResponse = {id: string; deviceLabel: string | null; lastUsedAt: string; current: boolean};

// ---------------------------------------------------------------------------------------------------------
// Leitura com a sessão: sessão encerrada leva de volta à entrada; outras falhas vão para o `error.tsx`.

async function read<T>(path: string): Promise<T> {
    await connection();
    try {
        return await portalFetch<T>(path);
    } catch (error) {
        if (error instanceof PortalApiError && error.status === 401) redirect(links.collaboratorLogin);
        throw error;
    }
}

const hhmm = (value: string | null | undefined): string | undefined => (value ? value.slice(0, 5) : undefined);
const orUndefined = <T>(value: T | null): T | undefined => value ?? undefined;

/** Hoje em São Paulo, "aaaa-mm-dd". */
export function today(): string {
    return new Intl.DateTimeFormat("en-CA", {timeZone: ZONE}).format(new Date());
}

const WEEKDAYS: {key: WeekDay; label: string}[] = [
    {key: "MONDAY", label: "Segunda"},
    {key: "TUESDAY", label: "Terça"},
    {key: "WEDNESDAY", label: "Quarta"},
    {key: "THURSDAY", label: "Quinta"},
    {key: "FRIDAY", label: "Sexta"},
    {key: "SATURDAY", label: "Sábado"},
    {key: "SUNDAY", label: "Domingo"},
];

function weekdayOf(date: string): WeekDay {
    const day = new Date(`${date}T12:00:00Z`).getUTCDay();
    return WEEKDAYS[(day + 6) % 7].key;
}

function monthLabel(date: string): string {
    const label = new Intl.DateTimeFormat("pt-BR", {month: "long", year: "numeric", timeZone: "UTC"}).format(new Date(`${date}T12:00:00Z`));
    return label.charAt(0).toUpperCase() + label.slice(1);
}

// ---------------------------------------------------------------------------------------------------------
// Leituras por requisição (layout e página compartilham a mesma chamada)

const profile = cache(() => read<ProfileResponse>(`${PORTAL}/me/profile`));
const journey = cache(() => read<JourneyResponse>(`${PORTAL}/attendance/journey`));
const clockContext = cache(() => read<ClockContextResponse>(`${ATTENDANCE}/mobile/context`));
/** Mês corrente até hoje: dias futuros ainda não contam no espelho nem no resumo. */
const currentTimesheet = cache(async () => {
    await connection();
    const now = today();
    return read<TimesheetResponse>(`${PORTAL}/attendance/timesheet?from=${now.slice(0, 8)}01&to=${now}`);
});

// ---------------------------------------------------------------------------------------------------------
// Escala

type SchedulePeriods = JourneyResponse["scheduleDays"][number];

/** Escala do dia em quatro horários. Um período só: sem intervalo. */
function scheduleTimes(day: SchedulePeriods | undefined): TodaySchedule | null {
    if (!day?.period1Start) return null;
    const end = day.period2End ?? day.period1End;
    if (!end) return null;
    if (!day.period2Start) return {start: hhmm(day.period1Start)!, end: hhmm(end)!};
    return {start: hhmm(day.period1Start)!, breakStart: hhmm(day.period1End), breakEnd: hhmm(day.period2Start), end: hhmm(end)!};
}

function expectedPunches(day: SchedulePeriods | undefined): string[] {
    const times = scheduleTimes(day);
    if (!times) return [];
    return [times.start, times.breakStart ?? "", times.breakEnd ?? "", times.end];
}

// ---------------------------------------------------------------------------------------------------------
// Espelho de ponto

const DAY_STATUSES: Record<string, TimesheetStatus> = {
    OK: "OK",
    IN_PROGRESS: "TODAY",
    PENDING_START: "TODAY",
    INCOMPLETE: "MISSING_PUNCH",
    MISSING: "MISSING_PUNCH",
    HOLIDAY: "HOLIDAY",
    DAY_OFF: "DAY_OFF",
    VACATION: "VACATION",
    LEAVE: "LEAVE",
    UNJUSTIFIED_ABSENCE: "ABSENCE",
};

function dayStatus(day: TimesheetDayResponse): TimesheetStatus {
    if (day.alerts?.includes("PENDING_REQUEST")) return "ADJUSTMENT_PENDING";
    return DAY_STATUSES[day.status] ?? "OK";
}

function dayNote(status: TimesheetStatus, day: TimesheetDayResponse): string | undefined {
    if (status === "ADJUSTMENT_PENDING") return "Você pediu ajuste deste dia. Aguardando o RH.";
    if (status !== "MISSING_PUNCH") return undefined;
    if (day.status === "MISSING") return "Nenhuma marcação neste dia. Se você trabalhou, peça o ajuste.";
    return "Falta marcação neste dia. Peça o ajuste para o dia contar no banco de horas.";
}

function toTimesheetDay(day: TimesheetDayResponse, schedule: Map<WeekDay, SchedulePeriods>, hourBankEnabled: boolean): TimesheetDay {
    const status = dayStatus(day);
    const worksToday = day.expectedMinutes > 0 && (status === "OK" || status === "TODAY" || status === "MISSING_PUNCH" || status === "ADJUSTMENT_PENDING");
    let expected = worksToday ? expectedPunches(schedule.get(weekdayOf(day.date))) : [];
    if (worksToday && expected.length === 0 && day.scheduledStart && day.scheduledEnd) {
        expected = [hhmm(day.scheduledStart)!, "", "", hhmm(day.scheduledEnd)!];
    }
    return {
        date: day.date,
        expected,
        punches: [day.clockIn, day.breakStart, day.breakEnd, day.clockOut].map((value) => hhmm(value) ?? null),
        workedMinutes: day.workedMinutes,
        balanceMinutes: hourBankEnabled ? day.hourBankMinutes : day.overtimeMinutes - day.debitMinutes,
        status,
        note: dayNote(status, day),
    };
}

// ---------------------------------------------------------------------------------------------------------
// Pedidos

const requestTypeTitle: Record<RequestType, string> = {
    TIME_ADJUSTMENT: "Ajuste de ponto",
    DAY_ABSENCE_EXCUSE: "Abono de falta",
    MEDICAL_CERTIFICATE: "Atestado médico",
    LEAVE_ABSENCE: "Afastamento",
    HOUR_BANK: "Banco de horas",
    OUTSIDE_SCHEDULE: "Trabalho fora da escala",
    OTHER: "Outro pedido",
};

function requestDetail(request: SubmissionResponse): string {
    const times = [
        request.clockIn ? `entrada às ${hhmm(request.clockIn)}` : null,
        request.breakStart ? `início do intervalo às ${hhmm(request.breakStart)}` : null,
        request.breakEnd ? `fim do intervalo às ${hhmm(request.breakEnd)}` : null,
        request.clockOut ? `saída às ${hhmm(request.clockOut)}` : null,
    ].filter(Boolean);
    const parts = [];
    if (times.length) {
        const text = times.join(", ");
        parts.push(`${text.charAt(0).toUpperCase()}${text.slice(1)}.`);
    }
    if (request.notes) parts.push(`Motivo: ${request.notes}`);
    return parts.join(" ");
}

// ---------------------------------------------------------------------------------------------------------
// API das telas

export const portalData = {
    collaborator: async (): Promise<PortalCollaborator> => {
        const data = await profile();
        return {
            name: data.name,
            socialName: orUndefined(data.socialName),
            jobTitle: orUndefined(data.jobTitle),
            department: orUndefined(data.departmentName),
            branchName: orUndefined(data.branchName),
            companyName: orUndefined(data.companyName),
            companyCode: orUndefined(data.companyCode),
            collaboratorCode: orUndefined(data.collaboratorCode),
            admissionDate: orUndefined(data.admissionDate),
            scheduleName: orUndefined(data.workScheduleName),
            cpf: orUndefined(data.cpf),
            birthDate: orUndefined(data.birthDate),
            email: orUndefined(data.email),
            phone: orUndefined(data.phone),
            address: orUndefined(data.address),
            vacation: data.vacation
                ? {days: data.vacation.entitledDays, deadline: data.vacation.concessiveEnd, expired: data.vacation.status === "EXPIRED"}
                : undefined,
        };
    },

    clock: async (): Promise<ClockContext> => {
        await connection();
        const [context, journeyData] = await Promise.all([clockContext(), journey()]);
        const day = journeyData.scheduleDays.find((item) => item.dayOfWeek === weekdayOf(today()));
        const record = context.todayRecord;
        const kinds: [TodayPunch["kind"], string | null | undefined][] = [
            ["IN", record?.clockIn],
            ["BREAK_START", record?.breakStart],
            ["BREAK_END", record?.breakEnd],
            ["OUT", record?.clockOut],
        ];
        const punches: TodayPunch[] = [];
        for (const [kind, time] of kinds) {
            if (!time) break;
            punches.push({kind, time: hhmm(time)!});
        }
        return {schedule: scheduleTimes(day), punches, requirePhoto: context.requirePhoto, requireLocation: context.requireLocation};
    },

    monthSummary: async (): Promise<MonthSummary> => {
        const [sheet, person] = await Promise.all([currentTimesheet(), profile()]);
        return {
            monthLabel: `${monthLabel(today()).split(" de ")[0]} até hoje`,
            workedMinutes: sheet.workedMinutes,
            expectedMinutes: sheet.expectedMinutes,
            hourBankEnabled: sheet.hourBankEnabled,
            hourBankMinutes: sheet.totalBalanceMinutes,
            vacation: person.vacation
                ? {days: person.vacation.entitledDays, deadline: person.vacation.concessiveEnd, expired: person.vacation.status === "EXPIRED"}
                : undefined,
        };
    },

    /** Espelho do mês corrente, do dia mais recente para o mais antigo. */
    timesheet: async (): Promise<TimesheetDay[]> => {
        const [sheet, journeyData] = await Promise.all([currentTimesheet(), journey()]);
        const schedule = new Map(journeyData.scheduleDays.map((day) => [day.dayOfWeek, day]));
        return sheet.days
            .filter((day) => day.status !== "NOT_EMPLOYED")
            .map((day) => toTimesheetDay(day, schedule, sheet.hourBankEnabled))
            .reverse();
    },

    currentMonthLabel: () => monthLabel(today()),

    schedule: async (): Promise<{name?: string; days: ScheduleDay[]}> => {
        const data = await journey();
        const byDay = new Map(data.scheduleDays.map((day) => [day.dayOfWeek, day]));
        return {
            name: orUndefined(data.workScheduleName),
            days: data.scheduleDays.length === 0
                ? []
                : WEEKDAYS.map(({key, label}) => {
                    const times = scheduleTimes(byDay.get(key));
                    return times ? {weekday: label, ...times} : {weekday: label};
                }),
        };
    },

    hourBank: async (): Promise<{enabled: boolean; balanceMinutes: number; entries: HourBankEntry[]}> => {
        await connection();
        const now = today();
        const [statement, journeyData] = await Promise.all([
            read<HourBankResponse>(`${PORTAL}/attendance/hour-bank?from=${now.slice(0, 8)}01&to=${now}`),
            journey(),
        ]);
        const entries: HourBankEntry[] = statement.lines
            .filter((line) => line.hourBankMinutes !== 0)
            .map((line) => ({date: line.date, description: hourBankDescription(line.status, line.hourBankMinutes), minutes: line.hourBankMinutes}))
            .reverse();
        if (statement.previousBalanceMinutes !== 0) {
            const firstDay = `${now.slice(0, 8)}01`;
            entries.push({date: firstDay, description: "Saldo trazido dos meses anteriores", minutes: statement.previousBalanceMinutes});
        }
        return {enabled: journeyData.hourBankEnabled, balanceMinutes: statement.totalBalanceMinutes, entries};
    },

    monthHistory: async (): Promise<MonthHistory[]> => {
        const data = await journey();
        return data.months.map((month) => ({
            month: monthLabel(month.month),
            workedMinutes: month.workedMinutes,
            expectedMinutes: month.expectedMinutes,
            balanceMinutes: month.hourBankMinutes,
            absences: month.unjustifiedAbsences,
        }));
    },

    holidays: async (): Promise<Holiday[]> => (await journey()).holidays,

    requests: async (): Promise<PortalRequest[]> => {
        const list = await read<SubmissionResponse[]>(`${ATTENDANCE}/mobile/submissions`);
        return list
            .map((request) => ({
                id: request.id,
                type: request.requestType,
                title: `${requestTypeTitle[request.requestType] ?? "Pedido"} — ${request.workDate.slice(8, 10)}/${request.workDate.slice(5, 7)}`,
                detail: requestDetail(request),
                requestedAt: request.submittedAt ?? request.createdAt,
                status: request.requestStatus,
                response: orUndefined(request.reviewReason),
            }))
            .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
    },

    documentGroups: async (): Promise<DocumentGroup[]> => {
        const documents = await read<DocumentResponse[]>(`${PORTAL}/documents`);
        const recent = Date.now() - 1000 * 60 * 60 * 24 * 15;
        const isNew = (date: string | null) => Boolean(date && new Date(date).getTime() > recent);
        const payslips = documents.filter((document) => document.kind === "PAYSLIP");
        const admission = documents.filter((document) => document.kind !== "PAYSLIP");
        return [
            {
                id: "payslips",
                title: "Holerites",
                description: "Disponíveis depois que a folha do mês é fechada.",
                documents: payslips.map((document) => ({
                    id: document.id,
                    title: document.referenceDate ? `Holerite de ${monthLabel(document.referenceDate).toLowerCase()}` : "Holerite",
                    subtitle: "Folha de pagamento",
                    date: orUndefined(document.availableAt),
                    href: `/api/colaborador/documentos/holerites/${document.id}`,
                    isNew: isNew(document.availableAt),
                })),
            },
            {
                id: "admission",
                title: "Contrato e admissão",
                description: "Contrato e documentos entregues na sua contratação.",
                documents: admission.map((document) => ({
                    id: document.id,
                    title: document.title,
                    subtitle: document.kind === "CONTRACT" ? "Contrato de trabalho" : "Documento da admissão",
                    date: orUndefined(document.availableAt),
                    href: `/api/colaborador/documentos/arquivos/${document.id}`,
                })),
            },
        ];
    },

    devices: async (): Promise<ConnectedDevice[]> => {
        const sessions = await read<SessionResponse[]>(`${PORTAL}/me/sessions`);
        return sessions.map((session) => ({
            id: session.id,
            label: session.deviceLabel ?? "Aparelho",
            lastUsedAt: session.lastUsedAt,
            current: session.current,
        }));
    },
};

function hourBankDescription(status: string, minutes: number): string {
    if (status === "UNJUSTIFIED_ABSENCE" || status === "MISSING") return "Falta no dia";
    if (status === "INCOMPLETE") return "Marcação incompleta";
    return minutes > 0 ? "Tempo a mais na jornada" : "Tempo a menos na jornada";
}
