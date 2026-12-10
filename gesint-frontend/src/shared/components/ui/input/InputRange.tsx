"use client";

import clsx from "clsx";
import {
    type KeyboardEvent,
    memo,
    type PointerEvent,
    type ReactNode,
    useCallback,
    useId,
    useLayoutEffect,
    useRef,
} from "react";

import { useFieldDisabled } from "@/shared/components/ui/FormReadOnly";

export type InputRangeProps = {
    value: number;
    /** Chamado ao soltar o arraste e a cada tecla (não a cada pixel do mouse). */
    onValueChange: (_value: number) => void;
    /** Nome da escala (ex.: "Tomada de decisão"). */
    label?: ReactNode;
    /** Polo do início da escala (ex.: "Cauteloso"). */
    minLabel?: string;
    /** Polo do fim da escala (ex.: "Destemido"). */
    maxLabel?: string;
    min?: number;
    max?: number;
    /** Granularidade do valor (setas do teclado e arredondamento ao soltar). */
    step?: number;
    /** Texto exibido à direita da barra. Padrão: posição em % do intervalo. */
    formatValue?: (_value: number, _percent: number) => string;
    disabled?: boolean;
    className?: string;
};

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

function toPercent(value: number, min: number, max: number): number {
    if (max <= min) return 0;
    return ((clamp(value, min, max) - min) / (max - min)) * 100;
}

/** Arredonda para o passo mais próximo (sem lixo de ponto flutuante: 0.1 + 0.2). */
function snapToStep(value: number, min: number, max: number, step: number): number {
    if (step <= 0) return clamp(value, min, max);
    const snapped = min + Math.round((value - min) / step) * step;
    return clamp(Number(snapped.toFixed(10)), min, max);
}

const defaultFormatValue = (_value: number, percent: number) => `${Math.round(percent)}%`;

/**
 * Escala entre dois polos (rótulo, polos nas pontas e valor à direita), no padrão WAI-ARIA de slider.
 *
 * Arraste sem atraso: durante o arraste a posição e o número são escritos direto no DOM (variável
 * `--gesint-range-fill` e texto do `<output>`), sem render do React; o marcador acompanha o ponteiro no
 * mesmo quadro. O valor arredondado pelo `step` sobe por `onValueChange` uma vez, ao soltar. Teclado:
 * setas (±step), PageUp/PageDown (±10 steps), Home/End.
 *
 * Estilo em `globals.css` (`.gesint-range*`).
 */
export const InputRange = memo(function InputRange({
    value,
    onValueChange,
    label,
    minLabel,
    maxLabel,
    min = 0,
    max = 100,
    step = 1,
    formatValue = defaultFormatValue,
    disabled: disabledProp = false,
    className,
}: InputRangeProps) {
    const disabled = useFieldDisabled(disabledProp);
    const labelId = useId();
    const rootRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const thumbRef = useRef<HTMLDivElement>(null);
    const outputRef = useRef<HTMLOutputElement>(null);
    /** Retângulo da trilha medido no início do arraste (evita layout a cada movimento). */
    const dragRectRef = useRef<DOMRect | null>(null);
    /** Valor arredondado da posição atual do arraste. */
    const dragValueRef = useRef(value);

    const describe = useCallback(
        (next: number) => {
            const display = formatValue(next, toPercent(next, min, max));
            const hasPoles = Boolean(minLabel || maxLabel);
            return {
                display,
                valueText: hasPoles ? `${display}, entre ${minLabel ?? ""} e ${maxLabel ?? ""}` : display,
            };
        },
        [formatValue, max, maxLabel, min, minLabel],
    );

    /** Escreve posição e texto direto no DOM. `percent` livre (contínuo); `snapped` para o número. */
    const paint = useCallback(
        (percent: number, snapped: number) => {
            rootRef.current?.style.setProperty("--gesint-range-fill", `${percent}%`);
            const { display, valueText } = describe(snapped);
            if (outputRef.current) outputRef.current.textContent = display;
            if (thumbRef.current) {
                thumbRef.current.setAttribute("aria-valuenow", String(snapped));
                thumbRef.current.setAttribute("aria-valuetext", valueText);
            }
        },
        [describe],
    );

    // Valor vindo de fora (ou confirmado ao soltar) redesenha; durante o arraste o pai não re-renderiza.
    useLayoutEffect(() => {
        if (dragRectRef.current) return;
        paint(toPercent(value, min, max), value);
    }, [max, min, paint, value]);

    const pointToValue = (clientX: number, rect: DOMRect) => {
        const ratio = rect.width > 0 ? clamp((clientX - rect.left) / rect.width, 0, 1) : 0;
        return { percent: ratio * 100, raw: min + ratio * (max - min) };
    };

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (disabled || event.button !== 0 || !trackRef.current) return;
        event.preventDefault();
        thumbRef.current?.focus({ preventScroll: true });
        trackRef.current.setPointerCapture(event.pointerId);
        dragRectRef.current = trackRef.current.getBoundingClientRect();
        rootRef.current?.setAttribute("data-dragging", "");
        moveTo(event.clientX);
    };

    const moveTo = (clientX: number) => {
        const rect = dragRectRef.current;
        if (!rect) return;
        const { percent, raw } = pointToValue(clientX, rect);
        const snapped = snapToStep(raw, min, max, step);
        dragValueRef.current = snapped;
        paint(percent, snapped);
    };

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (!dragRectRef.current) return;
        moveTo(event.clientX);
    };

    const endDrag = () => {
        if (!dragRectRef.current) return;
        dragRectRef.current = null;
        rootRef.current?.removeAttribute("data-dragging");
        const committed = dragValueRef.current;
        // Assenta o marcador no valor arredondado (transição curta via CSS).
        paint(toPercent(committed, min, max), committed);
        if (committed !== value) onValueChange(committed);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (disabled) return;
        const bigStep = step * 10;
        const deltas: Record<string, number> = {
            ArrowRight: step,
            ArrowUp: step,
            ArrowLeft: -step,
            ArrowDown: -step,
            PageUp: bigStep,
            PageDown: -bigStep,
        };
        let next: number | null = null;
        if (event.key in deltas) next = value + deltas[event.key];
        else if (event.key === "Home") next = min;
        else if (event.key === "End") next = max;
        if (next === null) return;
        event.preventDefault();
        const snapped = snapToStep(next, min, max, step);
        if (snapped !== value) onValueChange(snapped);
    };

    const initial = describe(value);

    return (
        <div ref={rootRef} className={clsx("gesint-range", disabled && "gesint-disabled-surface", className)}>
            {label ? (
                <span id={labelId} className="gesint-range__label">
                    {label}
                </span>
            ) : null}
            {minLabel || maxLabel ? (
                <div className="gesint-range__poles" aria-hidden>
                    <span>{minLabel}</span>
                    <span className="text-right">{maxLabel}</span>
                </div>
            ) : null}
            <div className="gesint-range__control">
                <div
                    ref={trackRef}
                    className="gesint-range__track"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    onLostPointerCapture={endDrag}
                >
                    <span className="gesint-range__rail" aria-hidden />
                    <span className="gesint-range__fill" aria-hidden />
                    <div
                        ref={thumbRef}
                        role="slider"
                        tabIndex={disabled ? -1 : 0}
                        className="gesint-range__thumb"
                        aria-labelledby={label ? labelId : undefined}
                        aria-valuemin={min}
                        aria-valuemax={max}
                        aria-valuenow={value}
                        aria-valuetext={initial.valueText}
                        aria-disabled={disabled || undefined}
                        onKeyDown={handleKeyDown}
                    />
                </div>
                {/* Texto escrito por `paint` (sem filhos do React para não brigar com o DOM). */}
                <output ref={outputRef} className="gesint-range__value" aria-hidden />
            </div>
        </div>
    );
});
