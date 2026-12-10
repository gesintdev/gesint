"use client";

import clsx from "clsx";
import { useId } from "react";

import { Loader2 } from "@/shared/components/icons";
import { useFieldDisabled } from "@/shared/components/ui/FormReadOnly";
import { canClearOptionalField, FieldClearButton } from "@/shared/components/ui/input/FieldClearButton";
import type { InputBaseProps } from "@/shared/components/ui/input/input-field.types";
import { fieldClass, InputFieldChrome } from "@/shared/components/ui/input/InputFieldChrome";

export function InputBase({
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
    displayValue,
    onDisplayChange,
    placeholder,
    leftIcon,
    rightSlot,
    className,
    inputClassName,
    autoComplete,
    autoFocus,
    inputMode,
    type = "text",
    min,
    max,
    step,
    maxLength,
    loading,
    onBlur,
    onFocus,
    onKeyDown,
    "aria-invalid": ariaInvalid,
}: InputBaseProps) {
    const disabled = useFieldDisabled(disabledProp);
    const autoId = useId();
    const id = idProp ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : autoId);
    const showClear = canClearOptionalField({
        required,
        disabled,
        readOnly,
        loading,
        value: displayValue,
    });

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
        >
            <div
                className={clsx(
                    "gesint-field",
                    fieldClass(disabled, readOnly, Boolean(error || ariaInvalid)),
                    className,
                )}
            >
                {leftIcon}
                <input
                    id={id}
                    type={type}
                    value={displayValue}
                    readOnly={readOnly}
                    disabled={disabled}
                    placeholder={placeholder}
                    autoComplete={autoComplete}
                    autoFocus={autoFocus}
                    inputMode={inputMode}
                    maxLength={maxLength}
                    min={min}
                    max={max}
                    step={step}
                    className={inputClassName}
                    aria-invalid={ariaInvalid ?? Boolean(error)}
                    aria-required={required}
                    onChange={(e) => onDisplayChange(e.target.value)}
                    onBlur={onBlur}
                    onFocus={onFocus}
                    onKeyDown={onKeyDown}
                />
                {showClear ? <FieldClearButton onClick={() => onDisplayChange("")} /> : null}
                {loading && <Loader2 className="size-4 shrink-0 animate-spin text-base-content/35" />}
                {rightSlot}
            </div>
        </InputFieldChrome>
    );
}
