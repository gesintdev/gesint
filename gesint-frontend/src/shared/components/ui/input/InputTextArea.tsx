"use client";

import clsx from "clsx";
import { type CSSProperties, useId } from "react";

import { useFieldDisabled } from "@/shared/components/ui/FormReadOnly";
import type { InputFieldChromeProps } from "@/shared/components/ui/input/input-field.types";
import { fieldClass, InputFieldChrome } from "@/shared/components/ui/input/InputFieldChrome";

export type InputTextAreaProps = InputFieldChromeProps & {
    value?: string | null;
    onValueChange?: (value: string) => void;
    /** Altura em linhas (padrão 5). O usuário ainda pode aumentar arrastando o canto. */
    rows?: number;
    maxLength?: number;
    className?: string;
    autoFocus?: boolean;
};

/** Texto multilinha do sistema: mesmo fundo, borda e foco dos outros campos. */
export function InputTextArea({
    label,
    hint,
    error,
    required,
    disabled: disabledProp,
    readOnly,
    wrapperClassName,
    id: idProp,
    sensitive,
    sensitivePermission,
    fieldTooltip,
    placeholder,
    value,
    onValueChange,
    rows = 5,
    maxLength,
    className,
    autoFocus,
}: InputTextAreaProps) {
    const disabled = useFieldDisabled(disabledProp);
    const autoId = useId();
    const id = idProp ?? `textarea-${autoId}`;

    return (
        <InputFieldChrome
            label={label}
            hint={hint}
            error={error}
            required={required}
            disabled={disabled}
            id={id}
            wrapperClassName={wrapperClassName}
            sensitive={sensitive}
            sensitivePermission={sensitivePermission}
            fieldTooltip={fieldTooltip}
        >
            <textarea
                id={id}
                rows={rows}
                value={value ?? ""}
                readOnly={readOnly}
                disabled={disabled}
                placeholder={placeholder}
                maxLength={maxLength}
                autoFocus={autoFocus}
                aria-invalid={Boolean(error)}
                aria-required={required}
                onChange={(event) => onValueChange?.(event.target.value)}
                style={{ "--gesint-textarea-rows": rows } as CSSProperties}
                className={clsx(
                    "gesint-field gesint-textarea w-full",
                    fieldClass(disabled, readOnly, Boolean(error)),
                    className,
                )}
            />
        </InputFieldChrome>
    );
}
