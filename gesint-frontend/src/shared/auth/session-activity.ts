/**
 * Último uso do sistema, compartilhado entre as abas do mesmo tenant (localStorage é por origem).
 *
 * Cada aba contava a inatividade sozinha: quem trabalhava numa aba era deslogado pela outra,
 * parada. E fechar o navegador zerava a contagem. Gravado aqui, o tempo parado vale para todas
 * as abas e continua contando com o navegador fechado.
 */
const LAST_ACTIVITY_KEY = "gesint:last-activity";

export const SESSION_INACTIVITY_LIMIT_MS = 60 * 60 * 1000;

export function markSessionActivity(at: number = Date.now()): void {
    try {
        window.localStorage.setItem(LAST_ACTIVITY_KEY, String(at));
    } catch {
        // armazenamento indisponível (aba anônima restrita): a aba segue contando sozinha
    }
}

export function readLastSessionActivity(): number | null {
    try {
        const raw = window.localStorage.getItem(LAST_ACTIVITY_KEY);
        const value = raw ? Number(raw) : NaN;
        return Number.isFinite(value) ? value : null;
    } catch {
        return null;
    }
}

export function clearSessionActivity(): void {
    try {
        window.localStorage.removeItem(LAST_ACTIVITY_KEY);
    } catch {
        // nada a limpar
    }
}

export function isSessionIdle(now: number = Date.now()): boolean {
    const last = readLastSessionActivity();
    return last !== null && now - last >= SESSION_INACTIVITY_LIMIT_MS;
}
