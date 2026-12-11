import type {RequestStatus, RequestType, TimesheetStatus} from "@/collaborator-portal/types";

type Tone = "success" | "warning" | "info" | "neutral" | "danger";

export const timesheetStatus: Record<TimesheetStatus, {label: string; tone: Tone}> = {
    OK: {label: "Completo", tone: "success"},
    MISSING_PUNCH: {label: "Falta marcação", tone: "danger"},
    ADJUSTMENT_PENDING: {label: "Ajuste em análise", tone: "warning"},
    HOLIDAY: {label: "Feriado", tone: "info"},
    DAY_OFF: {label: "Folga", tone: "neutral"},
    JUSTIFIED_ABSENCE: {label: "Abonado", tone: "info"},
};

export const requestStatus: Record<RequestStatus, {label: string; tone: Tone}> = {
    PENDING: {label: "Em análise", tone: "warning"},
    APPROVED: {label: "Aprovada", tone: "success"},
    REJECTED: {label: "Recusada", tone: "danger"},
};

export const requestTypeLabel: Record<RequestType, string> = {
    TIME_ADJUSTMENT: "Ajuste de ponto",
    VACATION: "Férias",
    LEAVE: "Afastamento",
    DECLARATION: "Declaração",
};
