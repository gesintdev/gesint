"use client";

import { useState } from "react";

import { Eye, EyeOff } from "@/shared/components/icons";
import type { InputFieldChromeProps } from "@/shared/components/ui/input/input-field.types";
import { InputBase } from "@/shared/components/ui/input/InputBase";

export type InputPasswordProps = InputFieldChromeProps & {
    value: string;
    onValueChange: (value: string) => void;
    placeholder?: string;
    autoComplete?: string;
    autoFocus?: boolean;
    className?: string;
};

export function InputPassword({
    value,
    onValueChange,
    autoComplete,
    autoFocus,
    required,
    className,
    ...chrome
}: InputPasswordProps) {
    const [visible, setVisible] = useState(false);

    return (
        <InputBase
            {...chrome}
            required={required}
            className={className}
            type={visible ? "text" : "password"}
            displayValue={value}
            onDisplayChange={onValueChange}
            autoComplete={autoComplete ?? (required ? "new-password" : "current-password")}
            autoFocus={autoFocus}
            rightSlot={
                <button
                    type="button"
                    tabIndex={-1}
                    className="gesint-password-toggle"
                    onClick={() => setVisible((current) => !current)}
                    aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                >
                    {visible ? (
                        <EyeOff className="size-4" strokeWidth={2} />
                    ) : (
                        <Eye className="size-4" strokeWidth={2} />
                    )}
                </button>
            }
        />
    );
}
