"use client";

import clsx from "clsx";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { ChevronDown } from "@/shared/components/icons";
import { useFieldDisabled } from "@/shared/components/ui/FormReadOnly";
import { isHexColor, normalizeHex, pushRecentColor } from "@/shared/components/ui/input/color.util";
import { ColorPickerPanel } from "@/shared/components/ui/input/ColorPickerPanel";
import { canClearOptionalField, FieldClearButton } from "@/shared/components/ui/input/FieldClearButton";
import type { InputFieldChromeProps } from "@/shared/components/ui/input/input-field.types";
import {
    fieldClass,
    InputFieldChrome,
} from "@/shared/components/ui/input/InputFieldChrome";
import { useClickOutside } from "@/shared/components/ui/input/use-listbox-keyboard";

/** Cor secundária do layout (`--color-secondary` / `--gesint-primary-dark`). */
export const GESINT_SECONDARY_COLOR = "#0062cc";

export type InputColorProps = InputFieldChromeProps & {
    value: string;
    onValueChange: (_value: string) => void;
    /** Hex usado quando o valor está vazio (exibe no preview). */
    fallbackColor?: string;
    allowClear?: boolean;
    className?: string;
};

/**
 * Campo de cor do Gesint: disparador no padrão do select (amostra + hex + seta) que abre o
 * `ColorPickerPanel` (área de saturação, matiz, hex com copiar, conta-gotas, recentes e paleta).
 */
export function InputColor({
    value,
    onValueChange,
    fallbackColor = GESINT_SECONDARY_COLOR,
    allowClear = true,
    className,
    disabled: disabledProp,
    readOnly,
    required,
    error,
    hint,
    id: idProp,
    ...chrome
}: InputColorProps) {
    const disabled = useFieldDisabled(disabledProp);
    const autoId = useId();
    const id = idProp ?? autoId;
    const normalized = normalizeHex(value);
    const hasColor = isHexColor(normalized);
    const preview = hasColor ? normalized : fallbackColor;
    const pickerHex = isHexColor(normalizeHex(preview)) ? normalizeHex(preview) : normalizeHex(GESINT_SECONDARY_COLOR);

    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const valueRef = useRef(normalized);
    useEffect(() => {
        valueRef.current = normalized;
    }, [normalized]);

    /** Fecha o painel e guarda a cor escolhida em "Cores recentes". */
    const close = useCallback(() => {
        if (!open) return;
        if (isHexColor(valueRef.current)) pushRecentColor(valueRef.current);
        setOpen(false);
    }, [open]);
    useClickOutside([rootRef, panelRef], close, open);

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            close();
            triggerRef.current?.focus();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [close, open]);

    const canOpen = !disabled && !readOnly;

    const handlePickerChange = useCallback(
        (hex: string) => onValueChange(normalizeHex(hex)),
        [onValueChange],
    );

    return (
        <InputFieldChrome {...chrome} id={id} error={error} required={required} disabled={disabled} readOnly={readOnly}>
            <div ref={rootRef} className="relative">
                <button
                    ref={triggerRef}
                    id={id}
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    disabled={disabled}
                    className={clsx(
                        "gesint-field gesint-color-field w-full text-left",
                        canOpen ? "cursor-pointer" : "cursor-default",
                        fieldClass(disabled, readOnly, Boolean(error)),
                        !hasColor && "gesint-select-trigger--placeholder",
                        className,
                    )}
                    onClick={() => {
                        if (!canOpen) return;
                        if (open) close();
                        else setOpen(true);
                    }}
                >
                    <span className="gesint-color-field__swatch" style={{ background: preview }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-mono">
                        {hasColor ? normalized : normalizeHex(fallbackColor)}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-base-content/40">
                        {canClearOptionalField({
                            required,
                            disabled,
                            readOnly,
                            value: allowClear ? normalized : "",
                        }) ? (
                            <FieldClearButton
                                embedded
                                onClick={() => {
                                    onValueChange("");
                                    setOpen(false);
                                }}
                            />
                        ) : null}
                        {canOpen ? (
                            <ChevronDown className={clsx("size-4 transition-transform", open && "rotate-180")} />
                        ) : null}
                    </span>
                </button>
                {open ? (
                    <ColorPickerPanel
                        ref={panelRef}
                        value={pickerHex}
                        anchorRef={triggerRef}
                        onChange={handlePickerChange}
                    />
                ) : null}
            </div>
            {/* A dica da tela explica o "vazio" no contexto dela; sem dica, cai na frase genérica. */}
            {!error && hint ? (
                <p className="gesint-hint">{hint}</p>
            ) : !error && !hasColor ? (
                <p className="gesint-hint">Sem cor definida usa a secundária do layout ({normalizeHex(fallbackColor)}).</p>
            ) : null}
        </InputFieldChrome>
    );
}
