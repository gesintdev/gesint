/**
 * Tipos das telas do Portal do Colaborador. Seguem o formato esperado da API do gesint-backend
 * (`/api/v1/collaborator-portal/**` e rotas "do próprio usuário" liberadas ao portal), para a troca do
 * mock pela integração mexer só em `data.ts`.
 */

export type PortalCollaborator = {
    name: string;
    socialName?: string;
    jobTitle: string;
    department: string;
    branchName: string;
    companyName: string;
    companyCode: string;
    collaboratorCode: string;
    admissionDate: string;
    scheduleName: string;
    cpf: string;
    birthDate: string;
    email?: string;
    phone?: string;
    address: string;
};

/** Ordem das marcações de um dia de trabalho. */
export type PunchKind = "IN" | "BREAK_START" | "BREAK_END" | "OUT";

export type TodaySchedule = {
    /** Horários previstos, "HH:mm". */
    start: string;
    breakStart: string;
    breakEnd: string;
    end: string;
};

export type TodayPunch = {kind: PunchKind; time: string};

export type MonthSummary = {
    monthLabel: string;
    workedMinutes: number;
    expectedMinutes: number;
    hourBankMinutes: number;
    vacationDays: number;
    vacationDeadline: string;
};

export type CompanyNotice = {id: string; title: string; summary: string; publishedAt: string};

export type TimesheetStatus =
    | "OK"
    | "MISSING_PUNCH"
    | "ADJUSTMENT_PENDING"
    | "HOLIDAY"
    | "DAY_OFF"
    | "JUSTIFIED_ABSENCE";

export type TimesheetDay = {
    date: string;
    /** Marcações previstas pela escala (entrada, intervalo, retorno, saída); vazio em folga e feriado. */
    expected: string[];
    punches: string[];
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

export type RequestType = "TIME_ADJUSTMENT" | "VACATION" | "LEAVE" | "DECLARATION";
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
    date: string;
    /** Disponibilizado nos últimos dias e ainda não aberto. */
    isNew?: boolean;
};

export type DocumentGroup = {
    id: string;
    title: string;
    description: string;
    documents: PortalDocument[];
};

export type ConnectedDevice = {id: string; label: string; lastUsedAt: string; current: boolean};
