"use client";

import clsx from "clsx";
import {
    forwardRef,
    type KeyboardEvent as ReactKeyboardEvent,
    type PointerEvent as ReactPointerEvent,
    type RefObject,
    useRef,
    useState,
} from "react";
import { createPortal } from "react-dom";

import { Pipette } from "@/shared/components/icons";
import { Button } from "@/shared/components/ui/Button";
import { CopyButton } from "@/shared/components/ui/CopyButton";
import {
    clampUnit,
    DEFAULT_COLOR_SWATCHES,
    hexToHsv,
    type Hsv,
    hsvToHex,
    hueCss,
    isHexColor,
    normalizeHex,
    readRecentColors,
} from "@/shared/components/ui/input/color.util";
import { useAnchoredPanelPosition } from "@/shared/components/ui/input/popover-placement";
import { usePopoverPortalRoot } from "@/shared/components/ui/input/popover-portal";

type ColorPickerPanelProps = {
    value: string;
    onChange: (_hex: string) => void;
    anchorRef: RefObject<HTMLElement | null>;
};

/** API nativa de conta-gotas (Chromium). Ausente no Firefox/Safari: o botão não aparece. */
type EyeDropperConstructor = new () => { open: () => Promise<{ sRGBHex: string }> };

function readEyeDropper(): EyeDropperConstructor | null {
    if (typeof window === "undefined") return null;
    return (window as unknown as { EyeDropper?: EyeDropperConstructor }).EyeDropper ?? null;
}

const SV_STEP = 0.01;
const HUE_STEP = 1;
const LARGE_STEP_FACTOR = 10;

function Swatch({ color, selected, onPick }: { color: string; selected: boolean; onPick: (_hex: string) => void }) {
    return (
        <button
            type="button"
            title={color}
            aria-label={`Usar ${color}`}
            aria-pressed={selected}
            className={clsx("gesint-color-picker__swatch", selected && "gesint-color-picker__swatch--selected")}
            style={{ background: color }}
            onClick={() => onPick(color)}
        />
    );
}

export const ColorPickerPanel = forwardRef<HTMLDivElement, ColorPickerPanelProps>(function ColorPickerPanel(
    { value, onChange, anchorRef },
    ref,
) {
    const portalRoot = usePopoverPortalRoot();
    const panelRef = useRef<HTMLDivElement>(null);
    const box = useAnchoredPanelPosition(true, anchorRef, panelRef, {
        gap: 6,
        width: "content",
        fallbackHeight: 420,
    });
    const setRef = (node: HTMLDivElement | null) => {
        panelRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
    };

    const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
    const [syncedValue, setSyncedValue] = useState(value);
    const [hexDraft, setHexDraft] = useState<string | null>(null);
    const [recentColors] = useState(readRecentColors);
    const [eyeDropper] = useState(readEyeDropper);

    // Valor trocado por fora (campo limpo, preset): reposiciona os marcadores. Quando o valor é o que o
    // próprio painel emitiu, mantém o HSV atual — assim o matiz não pula ao arrastar até cinza/preto.
    if (value !== syncedValue) {
        setSyncedValue(value);
        if (value.toUpperCase() !== hsvToHex(hsv)) setHsv(hexToHsv(value));
    }

    const svRef = useRef<HTMLDivElement>(null);
    const hueRef = useRef<HTMLDivElement>(null);

    const commit = (next: Hsv) => {
        const hex = hsvToHex(next);
        setHsv(next);
        setSyncedValue(hex);
        onChange(hex);
    };

    const pickHex = (hex: string) => {
        const normalized = normalizeHex(hex);
        if (!isHexColor(normalized)) return;
        setHexDraft(null);
        commit(hexToHsv(normalized));
    };

    // O matiz não muda ao arrastar a área de saturação/brilho (e vice-versa), então o fechamento do
    // `pointerdown` já tem os valores certos para o arrasto inteiro.
    const startDrag = (event: ReactPointerEvent<HTMLDivElement>, onMove: (_x: number, _y: number) => void) => {
        event.preventDefault();
        event.currentTarget.focus();
        onMove(event.clientX, event.clientY);
        const move = (e: PointerEvent) => onMove(e.clientX, e.clientY);
        const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
    };

    const pickSv = (clientX: number, clientY: number) => {
        const rect = svRef.current?.getBoundingClientRect();
        if (!rect) return;
        commit({
            h: hsv.h,
            s: clampUnit((clientX - rect.left) / rect.width),
            v: clampUnit(1 - (clientY - rect.top) / rect.height),
        });
    };

    const pickHue = (clientX: number) => {
        const rect = hueRef.current?.getBoundingClientRect();
        if (!rect) return;
        commit({ ...hsv, h: clampUnit((clientX - rect.left) / rect.width) * 359.999 });
    };

    const handleSvKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        const step = SV_STEP * (event.shiftKey ? LARGE_STEP_FACTOR : 1);
        const delta: Record<string, [number, number]> = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, step],
            ArrowDown: [0, -step],
        };
        const move = delta[event.key];
        if (!move) return;
        event.preventDefault();
        commit({ h: hsv.h, s: clampUnit(hsv.s + move[0]), v: clampUnit(hsv.v + move[1]) });
    };

    const handleHueKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        const step = HUE_STEP * (event.shiftKey ? LARGE_STEP_FACTOR : 1);
        const direction = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0;
        if (!direction) return;
        event.preventDefault();
        commit({ ...hsv, h: Math.min(359.999, Math.max(0, hsv.h + direction * step)) });
    };

    const pickFromScreen = async () => {
        if (!eyeDropper) return;
        try {
            const result = await new eyeDropper().open();
            pickHex(result.sRGBHex);
        } catch {
            /* usuário cancelou com Esc */
        }
    };

    if (!portalRoot) return null;

    const hex = hsvToHex(hsv);
    const hueColor = hueCss(hsv.h);

    return createPortal(
        <div
            ref={setRef}
            className="gesint-color-picker surface-popover fixed z-200"
            style={{
                position: "fixed",
                top: box.top,
                left: box.left,
                maxHeight: box.maxHeight ?? undefined,
                overflowY: box.maxHeight != null ? "auto" : undefined,
            }}
            role="dialog"
            aria-label="Seletor de cor"
        >
            <div
                ref={svRef}
                role="slider"
                tabIndex={0}
                aria-label="Saturação e brilho"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(hsv.s * 100)}
                aria-valuetext={`Saturação ${Math.round(hsv.s * 100)}%, brilho ${Math.round(hsv.v * 100)}%`}
                className="gesint-color-picker__area"
                style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueColor})` }}
                onPointerDown={(event) => startDrag(event, pickSv)}
                onKeyDown={handleSvKey}
            >
                <span
                    className="gesint-color-picker__area-thumb"
                    style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
                />
            </div>

            <div
                ref={hueRef}
                role="slider"
                tabIndex={0}
                aria-label="Matiz"
                aria-valuemin={0}
                aria-valuemax={360}
                aria-valuenow={Math.round(hsv.h)}
                className="gesint-color-picker__hue"
                onPointerDown={(event) => startDrag(event, (x) => pickHue(x))}
                onKeyDown={handleHueKey}
            >
                <span
                    className="gesint-color-picker__hue-thumb"
                    style={{ left: `${(hsv.h / 360) * 100}%`, background: hueColor }}
                />
            </div>

            <div className="gesint-color-picker__values">
                <span className="gesint-color-picker__preview" style={{ background: hex }} aria-hidden />
                <div className="gesint-color-picker__hex">
                    <input
                        type="text"
                        aria-label="Código hexadecimal"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={7}
                        value={hexDraft ?? hex}
                        onFocus={(event) => {
                            setHexDraft(hex);
                            event.currentTarget.select();
                        }}
                        onChange={(event) => {
                            const next = event.target.value;
                            setHexDraft(next);
                            const normalized = normalizeHex(next);
                            if (isHexColor(normalized)) {
                                commit(hexToHsv(normalized));
                            }
                        }}
                        onBlur={() => setHexDraft(null)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                event.currentTarget.blur();
                            }
                        }}
                    />
                    <CopyButton value={hex} label="cor" className="gesint-color-picker__copy" />
                </div>
                {eyeDropper ? (
                    <Button
                        type="button"
                        variant="outline"
                        className="gesint-color-picker__dropper"
                        aria-label="Capturar cor da tela"
                        title="Capturar cor da tela"
                        leftIcon={<Pipette className="size-4" />}
                        onClick={pickFromScreen}
                    />
                ) : null}
            </div>

            {recentColors.length ? (
                <div className="gesint-color-picker__group">
                    <p className="gesint-color-picker__group-title">Cores recentes</p>
                    <div className="gesint-color-picker__swatches">
                        {recentColors.map((color) => (
                            <Swatch key={color} color={color} selected={color === hex} onPick={pickHex} />
                        ))}
                    </div>
                </div>
            ) : null}

            <div className="gesint-color-picker__group">
                <p className="gesint-color-picker__group-title">Cores padrão</p>
                <div className="gesint-color-picker__swatches">
                    {DEFAULT_COLOR_SWATCHES.map((color) => (
                        <Swatch key={color} color={color} selected={color === hex} onPick={pickHex} />
                    ))}
                </div>
            </div>
        </div>,
        portalRoot,
    );
});
