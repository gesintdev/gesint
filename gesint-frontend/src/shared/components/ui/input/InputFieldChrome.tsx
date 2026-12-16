"use client";

import clsx from "clsx";
import type { ReactNode } from "react";

import type { InputFieldChromeProps } from "@/shared/components/ui/input/input-field.types";
import {
    RestrictedFieldSurface,
    useIsSensitiveFieldRestricted,
} from "@/shared/components/ui/input/RestrictedFieldSurface";
import { Tooltip } from "@/shared/components/ui/Tooltip";

export function InputFieldChrome({
    label,
    hint,
    error,
    required,
    id,
    labelFor = true,
    wrapperClassName,
    sensitive,
    sensitivePermission,
    fieldTooltip,
    children,
}: InputFieldChromeProps & { children: ReactNode }) {
    const labelId = id ? `${id}-label` : undefined;
    const restricted = useIsSensitiveFieldRestricted(sensitive, sensitivePermission);

    return (
        <div className={wrapperClassName}>
            {label &&
                labelId &&
                (labelFor ? (
                    <label htmlFor={id} className="gesint-label">
                        {label}
                        {required && <span className="ms-0.5 text-error">*</span>}
                    </label>
                ) : (
                    <span id={labelId} className="gesint-label">
                        {label}
                        {required && <span className="ms-0.5 text-error">*</span>}
                    </span>
                ))}
            {label && !labelId && (
                <span className="gesint-label">
                    {label}
                    {required && <span className="ms-0.5 text-error">*</span>}
                </span>
            )}
            {restricted ? (
                <RestrictedFieldSurface id={id} />
            ) : fieldTooltip ? (
                <Tooltip
                    label={fieldTooltip.label}
                    description={fieldTooltip.description}
                    delay={fieldTooltip.delay}
                    align="start"
                    block
                    className="w-full flex-col"
                >
                    {children}
                </Tooltip>
            ) : (
                children
            )}
            {!restricted && error ? (
                <p className="gesint-error-text">{error}</p>
            ) : !restricted && hint ? (
                <p className="gesint-hint">{hint}</p>
            ) : null}
        </div>
    );
}

export function fieldClass(disabled?: boolean, readOnly?: boolean, hasError?: boolean) {
    return clsx(
        disabled && "gesint-field--disabled",
        readOnly && "gesint-field--readonly",
        hasError && "border-error/60 focus-within:ring-error/25",
    );
}
