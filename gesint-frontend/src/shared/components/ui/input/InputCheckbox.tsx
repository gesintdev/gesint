"use client";

import clsx from "clsx";
import {type ReactNode, useEffect, useRef} from "react";

import { useFieldDisabled } from "@/shared/components/ui/FormReadOnly";

export type CheckboxState = "unchecked" | "indeterminate" | "checked";

export type InputCheckboxProps = {
    /** API de 3 estados (preferida para select-all / parcial). */
    state?: CheckboxState;
    /** API binária. Ignorada quando `state` é informado. */
    checked?: boolean;
    /** Clique sem valor: o pai decide o próximo estado (ex.: parcial → cheio). */
    onChange?: () => void;
    /** Clique binário: recebe o próximo valor checked. */
    onCheckedChange?: (checked: boolean) => void;
    label?: ReactNode;
    /** Frase abaixo do rótulo (só na variante `option`). */
    description?: ReactNode;
    labelClassName?: string;
    /**
     * `plain` (padrão): checkbox + rótulo soltos. `option`: opção em caixa (`.gesint-choice-option`, mesmo
     * visual do `InputRadio`), realçada quando marcada. Use em listas de opções (ex.: ações de um perfil).
     */
    variant?: "plain" | "option";
    disabled?: boolean;
    readOnly?: boolean;
    className?: string;
    size?: "xs" | "sm" | "md";
    "aria-label"?: string;
};

const SIZE_CLASS = {
    xs: "checkbox-xs",
    sm: "checkbox-sm",
    md: "checkbox-md",
} as const;

/**
 * Checkbox DaisyUI com 3 estados:
 * - unchecked: vazio
 * - indeterminate: parcialmente selecionado (traço nativo)
 * - checked: totalmente selecionado (check nativo)
 */
export function InputCheckbox({
    state,
    checked = false,
    onChange,
    onCheckedChange,
    label,
    description,
    labelClassName,
    variant = "plain",
    disabled: disabledProp = false,
    readOnly = false,
    className,
    size = "sm",
    "aria-label": ariaLabel,
}: InputCheckboxProps) {
    const disabled = useFieldDisabled(disabledProp);
    const inputRef = useRef<HTMLInputElement>(null);
    const resolvedState: CheckboxState = state ?? (checked ? "checked" : "unchecked");
    const interactive = !disabled && !readOnly;
    const hasLabel = label != null && label !== "";
    const labelText = typeof label === "string" ? label : undefined;
    const option = variant === "option";

    useEffect(() => {
        const el = inputRef.current;
        if (!el) return;
        el.indeterminate = resolvedState === "indeterminate";
        // Garante sync visual em browsers/DaisyUI com controlled checkbox.
        el.checked = resolvedState === "checked";
    }, [resolvedState]);

    const toggle = () => {
        if (!interactive) return;
        if (onChange) {
            onChange();
            return;
        }
        onCheckedChange?.(resolvedState !== "checked");
    };

    return (
        <span
            className={clsx(
                "flex items-center gap-2 leading-none",
                interactive ? "cursor-pointer" : "cursor-default",
                option && "gesint-choice-option gesint-choice-option--outlined",
                option && description != null && "gesint-choice-option--multiline",
                option && resolvedState !== "unchecked" && "gesint-choice-option--active",
                option && !interactive && "gesint-choice-option--disabled",
                !option && disabled && "opacity-60",
                className,
            )}
            onMouseDown={(event) => {
                // Evita foco/scroll no wrapper; não bloqueia o input nativo.
                if ((event.target as HTMLElement).closest("input")) return;
                event.preventDefault();
            }}
            onClick={(event) => {
                if ((event.target as HTMLElement).closest("input")) return;
                toggle();
            }}
        >
            <input
                ref={inputRef}
                type="checkbox"
                className={clsx("checkbox checkbox-primary shrink-0", SIZE_CLASS[size])}
                checked={resolvedState === "checked"}
                disabled={disabled}
                readOnly={readOnly}
                tabIndex={readOnly ? -1 : undefined}
                aria-label={ariaLabel ?? labelText}
                aria-checked={resolvedState === "indeterminate" ? "mixed" : resolvedState === "checked"}
                onChange={(event) => {
                    if (!interactive) return;
                    // Mantem controlled: reverte o flip nativo ate o pai aplicar o estado.
                    event.target.checked = resolvedState === "checked";
                    event.target.indeterminate = resolvedState === "indeterminate";
                    if (onChange) {
                        onChange();
                        return;
                    }
                    onCheckedChange?.(resolvedState !== "checked");
                }}
            />
            {hasLabel && option ? (
                <span className="flex min-w-0 flex-1 flex-col justify-center">
                    <span className={clsx("gesint-choice-option__label", labelClassName)}>{label}</span>
                    {description != null ? <span className="gesint-hint mt-0">{description}</span> : null}
                </span>
            ) : hasLabel ? (
                <span className={clsx("text-sm font-normal leading-none text-base-content", labelClassName)}>
                    {label}
                </span>
            ) : null}
        </span>
    );
}

export function resolveCheckboxState(selectedCount: number, totalCount: number): CheckboxState {
    if (totalCount <= 0 || selectedCount <= 0) return "unchecked";
    if (selectedCount >= totalCount) return "checked";
    return "indeterminate";
}
