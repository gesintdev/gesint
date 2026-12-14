/**
 * Tipos das telas do Portal do Colaborador. `data.ts` monta cada um a partir da API do gesint-backend
 * (`/api/v1/collaborator-portal/**` e rotas "do próprio usuário" liberadas ao portal).
 */

export type PortalCollaborator = {
    name: string;
    socialName?: string;
    jobTitle?: string;
    department?: string;
    branchName?: string;
    companyName?: string;
    companyCode?: string;
    collaboratorCode?: string;
    admissionDate?: string;
    scheduleName?: string;
    /** Mascarado pelo backend: `***.482.913-**`. */
    cpf?: string;
    birthDate?: string;
    email?: string;
    phone?: string;
    address?: string;
    vacation?: VacationBalance;
};

export type VacationBalance = {
    days: number;
    /** Último dia para tirar as férias (fim do período concessivo). */
    deadline: string;
    expired: boolean;
};

/** Ordem das marcações de um dia de trabalho. */
export type PunchKind = "IN" | "BREAK_START" | "BREAK_END" | "OUT";

export type TodaySchedule = {
    /** Horários previstos, "HH:mm". Sem intervalo na escala, `breakStart` e `breakEnd` ficam vazios. */
    start: string;
    breakStart?: string;
    breakEnd?: string;
    end: string;
};

export type TodayPunch = {kind: PunchKind; time: string};

/** O que o portal precisa para registrar o ponto de hoje. */
export type ClockContext = {
    schedule: TodaySchedule | null;
    punches: TodayPunch[];
    requirePhoto: boolean;
    requireLocation: boolean;
};

export type MonthSummary = {
    monthLabel: string;
    workedMinutes: number;
    expectedMinutes: number;
    hourBankEnabled: boolean;
    hourBankMinutes: number;
    vacation?: VacationBalance;
};

export type TimesheetStatus =
    | "OK"
    | "TODAY"
    | "MISSING_PUNCH"
    | "ADJUSTMENT_PENDING"
    | "HOLIDAY"
    | "DAY_OFF"
    | "VACATION"
    | "LEAVE"
    | "ABSENCE";

export type TimesheetDay = {
    date: string;
    /** Marcações previstas pela escala (entrada, intervalo, retorno, saída); vazio em folga e feriado. */
    expected: string[];
    /** As quatro marcações na ordem; `null` onde não houve registro. */
    punches: (string | null)[];
    workedMinutes: number;
    balanceMinutes: number;
    status: TimesheetStatus;
    note?: string;
};

export type ScheduleDay = {
    weekday: string;
    start?: string;
    breakStart?: string;
    breakEnd?: string;
    end?: string;
};

export type HourBankEntry = {date: string; description: string; minutes: number};

export type MonthHistory = {
    month: string;
    workedMinutes: number;
    expectedMinutes: number;
    balanceMinutes: number;
    absences: number;
};

export type Holiday = {date: string; name: string};

/** Tipos de pedido do ponto no backend (`AttendanceRequestTypeEnum`). */
export type RequestType =
    | "TIME_ADJUSTMENT"
    | "DAY_ABSENCE_EXCUSE"
    | "MEDICAL_CERTIFICATE"
    | "LEAVE_ABSENCE"
    | "HOUR_BANK"
    | "OUTSIDE_SCHEDULE"
    | "OTHER";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED";

export type PortalRequest = {
    id: string;
    type: RequestType;
    title: string;
    detail: string;
    requestedAt: string;
    status: RequestStatus;
    /** Resposta do RH, quando houver. */
    response?: string;
};

export type PortalDocument = {
    id: string;
    title: string;
    subtitle: string;
    date?: string;
    /** Endereço do download no próprio site (o site busca o arquivo no backend). */
    href: string;
    /** Disponibilizado nos últimos dias. */
    isNew?: boolean;
};

export type DocumentGroup = {
    id: string;
    title: string;
    description: string;
    documents: PortalDocument[];
};

export type ConnectedDevice = {id: string; label: string; lastUsedAt: string; current: boolean};
