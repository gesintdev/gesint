const zone = "America/Sao_Paulo";

/** Data "aaaa-mm-dd" ao meio-dia, para o fuso não trocar o dia. */
function parseDay(value: string): Date {
    return new Date(value.length === 10 ? `${value}T12:00:00-03:00` : value);
}

/** 8610 → "143h 30min". */
export function formatHours(minutes: number): string {
    const abs = Math.abs(minutes);
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    return `${h}h ${String(m).padStart(2, "0")}min`;
}

/** 260 → "+4h 20min"; -70 → "−1h 10min"; 0 → "0h 00min". */
export function formatBalance(minutes: number): string {
    if (minutes === 0) return formatHours(0);
    return `${minutes > 0 ? "+" : "−"}${formatHours(minutes)}`;
}

export function balanceTone(minutes: number): "positive" | "negative" | "zero" {
    return minutes > 0 ? "positive" : minutes < 0 ? "negative" : "zero";
}

/** "2026-12-03" → "03/12". */
export function formatDayMonth(value: string): string {
    return new Intl.DateTimeFormat("pt-BR", {day: "2-digit", month: "2-digit", timeZone: zone}).format(parseDay(value));
}

/** "2026-12-03" → "03/12/2026". */
export function formatDate(value: string): string {
    return new Intl.DateTimeFormat("pt-BR", {dateStyle: "short", timeZone: zone}).format(parseDay(value));
}

/** "2026-12-03" → "qua." */
export function formatWeekdayShort(value: string): string {
    return new Intl.DateTimeFormat("pt-BR", {weekday: "short", timeZone: zone}).format(parseDay(value));
}

/** "2026-12-03" → "3 de dezembro". */
export function formatLongDay(value: string): string {
    return new Intl.DateTimeFormat("pt-BR", {day: "numeric", month: "long", timeZone: zone}).format(parseDay(value));
}

/** "2026-12-10T17:52:00-03:00" → "10/12 às 17:52". */
export function formatDateTime(value: string): string {
    const date = parseDay(value);
    const day = new Intl.DateTimeFormat("pt-BR", {day: "2-digit", month: "2-digit", timeZone: zone}).format(date);
    const time = new Intl.DateTimeFormat("pt-BR", {hour: "2-digit", minute: "2-digit", timeZone: zone}).format(date);
    return `${day} às ${time}`;
}

export function firstName(fullName: string): string {
    return fullName.trim().split(/\s+/)[0] ?? fullName;
}

export function initials(fullName: string): string {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

/** "08:40" → 520. */
export function timeToMinutes(value: string): number {
    const [h, m] = value.split(":").map(Number);
    return h * 60 + m;
}
