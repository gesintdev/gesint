/** Utilitários do seletor de cor (`InputColor` / `ColorPickerPanel`). Cores sempre em `#RRGGBB` maiúsculo. */

export type Hsv = { h: number; s: number; v: number };

const HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;

/** Paleta "Cores padrão" do seletor (duas fileiras de 11). */
export const DEFAULT_COLOR_SWATCHES = [
    "#2563EB",
    "#0062CC",
    "#0EA5E9",
    "#14B8A6",
    "#10B981",
    "#84CC16",
    "#FACC15",
    "#F59E0B",
    "#F97316",
    "#F05A3C",
    "#EF4444",
    "#8B5CF6",
    "#C026D3",
    "#EC4899",
    "#E9D5FF",
    "#E2E8F0",
    "#F1F5F9",
    "#94A3B8",
    "#475569",
    "#1F2937",
    "#111827",
    "#FFFFFF",
] as const;

const RECENT_COLORS_STORAGE_KEY = "gesint-recent-colors";
const RECENT_COLORS_LIMIT = 8;

export function isHexColor(value: string): boolean {
    return HEX_PATTERN.test(value);
}

/** Aceita "0062cc" ou "#0062cc"; devolve `#0062CC` quando válido, senão o texto aparado. */
export function normalizeHex(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) return "";
    const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
    return isHexColor(withHash) ? withHash.toUpperCase() : trimmed;
}

function clamp(n: number, min: number, max: number) {
    return Math.min(max, Math.max(min, n));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
    if (!isHexColor(hex)) return null;
    return {
        r: parseInt(hex.slice(1, 3), 16),
        g: parseInt(hex.slice(3, 5), 16),
        b: parseInt(hex.slice(5, 7), 16),
    };
}

function rgbToHex(r: number, g: number, b: number): string {
    const to = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
    return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

function rgbToHsv(r: number, g: number, b: number): Hsv {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
        if (max === rn) h = ((gn - bn) / d) % 6;
        else if (max === gn) h = (bn - rn) / d + 2;
        else h = (rn - gn) / d + 4;
        h *= 60;
        if (h < 0) h += 360;
    }
    const s = max === 0 ? 0 : d / max;
    return { h, s, v: max };
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let rp = 0;
    let gp = 0;
    let bp = 0;
    if (h < 60) [rp, gp, bp] = [c, x, 0];
    else if (h < 120) [rp, gp, bp] = [x, c, 0];
    else if (h < 180) [rp, gp, bp] = [0, c, x];
    else if (h < 240) [rp, gp, bp] = [0, x, c];
    else if (h < 300) [rp, gp, bp] = [x, 0, c];
    else [rp, gp, bp] = [c, 0, x];
    return { r: (rp + m) * 255, g: (gp + m) * 255, b: (bp + m) * 255 };
}

export function hsvToHex(hsv: Hsv): string {
    const { r, g, b } = hsvToRgb(hsv.h, hsv.s, hsv.v);
    return rgbToHex(r, g, b);
}

export function hexToHsv(hex: string): Hsv {
    const rgb = hexToRgb(hex);
    return rgb ? rgbToHsv(rgb.r, rgb.g, rgb.b) : { h: 210, s: 1, v: 0.8 };
}

/** Cor pura do matiz (fundo da área de saturação/brilho e marcador da barra). */
export function hueCss(h: number): string {
    const { r, g, b } = hsvToRgb(h, 1, 1);
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

export function clampUnit(n: number) {
    return clamp(n, 0, 1);
}

/** Cores usadas por último neste navegador (mais recente primeiro). */
export function readRecentColors(): string[] {
    if (typeof window === "undefined") return [];
    try {
        const parsed: unknown = JSON.parse(window.localStorage.getItem(RECENT_COLORS_STORAGE_KEY) ?? "[]");
        return Array.isArray(parsed)
            ? parsed.filter((item): item is string => typeof item === "string" && isHexColor(item)).slice(0, RECENT_COLORS_LIMIT)
            : [];
    } catch {
        return [];
    }
}

export function pushRecentColor(hex: string) {
    if (typeof window === "undefined" || !isHexColor(hex)) return;
    const color = hex.toUpperCase();
    const next = [color, ...readRecentColors().filter((item) => item !== color)].slice(0, RECENT_COLORS_LIMIT);
    try {
        window.localStorage.setItem(RECENT_COLORS_STORAGE_KEY, JSON.stringify(next));
    } catch {
        /* armazenamento indisponível: recentes ficam só nesta sessão */
    }
}
