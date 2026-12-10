"use client";

import clsx from "clsx";
import { useId, useRef, useState } from "react";

import { Calendar } from "@/shared/components/icons";
import { useFieldDisabled } from "@/shared/components/ui/FormReadOnly";
import { DatetimePickerPanel } from "@/shared/components/ui/input/DatetimePickerPanel";
import { canClearOptionalField, FieldClearButton } from "@/shared/components/ui/input/FieldClearButton";
import type { InputFieldChromeProps } from "@/shared/components/ui/input/input-field.types";
import { fieldClass, InputFieldChrome } from "@/shared/components/ui/input/InputFieldChrome";
import { useClickOutside } from "@/shared/components/ui/input/use-listbox-keyboard";
import { formatDatetimeBr } from "@/shared/lib/input/date";

export type InputDatetimeProps = InputFieldChromeProps & {
    value: string;
    onValueChange: (isoLocal: string) => void;
    min?: string;
    max?: string;
    className?: string;
};

export function InputDatetime({
    value,
    onValueChange,
    min,
    max,
    label,
    hint,
    error,
    required,
    disabled: disabledProp,
    readOnly,
    id: idProp,
    wrapperClassName,
    sensitive,
    sensitivePermission,
    className,
}: InputDatetimeProps) {
    const disabled = useFieldDisabled(disabledProp);
    const autoId = useId();
    const id = idProp ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : autoId);
    const rootRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);

    useClickOutside([rootRef, panelRef], () => setOpen(false), open);

    const display = formatDatetimeBr(value);

    return (
        <InputFieldChrome
            label={label}
            hint={hint}
            error={error}
            required={required}
            disabled={disabled}
            id={id}
            wrapperClassName={clsx(wrapperClassName, "min-w-0")}
            sensitive={sensitive}
            sensitivePermission={sensitivePermission}
        >
            <div ref={rootRef} className="relative w-full min-w-0">
                <button
                    type="button"
                    id={id}
                    disabled={disabled || readOnly}
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    className={clsx(
                        "gesint-field w-full cursor-pointer text-left",
                        fieldClass(disabled, readOnly, Boolean(error)),
                        !display && "gesint-select-trigger--placeholder",
                        className,
                    )}
                    onClick={() => !disabled && !readOnly && setOpen((v) => !v)}
                >
                    <span className="min-w-0 flex-1 truncate">{display || "DD/MM/AAAA HH:mm"}</span>
                    {canClearOptionalField({ required, disabled, readOnly, value: display }) ? (
                        <FieldClearButton embedded onClick={() => onValueChange("")} />
                    ) : null}
                    <Calendar className="size-4 shrink-0 text-base-content/40" aria-hidden />
                </button>
                {open && !readOnly && !disabled && (
                    <DatetimePickerPanel
                        ref={panelRef}
                        anchorRef={rootRef}
                        value={value}
                        min={min}
                        max={max}
                        onChange={(next) => {
                            onValueChange(next);
                        }}
                    />
                )}
            </div>
        </InputFieldChrome>
    );
}
