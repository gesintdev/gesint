import type {RequestStatus, RequestType, TimesheetStatus} from "@/collaborator-portal/types";

type Tone = "success" | "warning" | "info" | "neutral" | "danger";

export const timesheetStatus: Record<TimesheetStatus, {label: string; tone: Tone}> = {
    OK: {label: "Completo", tone: "success"},
    TODAY: {label: "Hoje", tone: "info"},
    MISSING_PUNCH: {label: "Falta marcação", tone: "danger"},
    ADJUSTMENT_PENDING: {label: "Ajuste em análise", tone: "warning"},
    HOLIDAY: {label: "Feriado", tone: "info"},
    DAY_OFF: {label: "Folga", tone: "neutral"},
    VACATION: {label: "Férias", tone: "info"},
    LEAVE: {label: "Afastamento", tone: "info"},
    ABSENCE: {label: "Falta", tone: "danger"},
};

export const requestStatus: Record<RequestStatus, {label: string; tone: Tone}> = {
    PENDING: {label: "Em análise", tone: "warning"},
    APPROVED: {label: "Aprovada", tone: "success"},
    REJECTED: {label: "Recusada", tone: "danger"},
};

export const requestTypeLabel: Record<RequestType, string> = {
    TIME_ADJUSTMENT: "Ajuste de ponto",
    DAY_ABSENCE_EXCUSE: "Abono de falta",
    MEDICAL_CERTIFICATE: "Atestado médico",
    LEAVE_ABSENCE: "Afastamento",
    HOUR_BANK: "Banco de horas",
    OUTSIDE_SCHEDULE: "Trabalho fora da escala",
    OTHER: "Outro pedido",
};
