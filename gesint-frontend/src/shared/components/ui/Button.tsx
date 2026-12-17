"use client";

import clsx from "clsx";
import type {ButtonHTMLAttributes, ReactNode} from "react";

import {useFormReadOnly} from "@/shared/components/ui/FormReadOnly";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger" | "warning" | "success";

type ButtonSize = "xs" | "sm" | "md" | "lg";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    leftIcon?: ReactNode;
    rightIcon?: ReactNode;
    /** Acao de consulta (ver, baixar): continua ativa em formulario so de consulta (FormReadOnlyProvider). */
    readOnlySafe?: boolean;
};

const variantClass: Record<ButtonVariant, string> = {
    primary: "gesint-btn--primary",
    secondary: "gesint-btn--secondary",
    ghost: "gesint-btn--ghost",
    outline: "gesint-btn--outline",
    danger: "gesint-btn--danger",
    warning: "gesint-btn--warning",
    success: "gesint-btn--success",
};
/**
 * sm/md/lg — altura unificada via --gesint-control-h.
 * xs — ação compacta dentro de painéis (22px), ex.: "Adicionar/Remover todos".
 * lg só aumenta padding e fonte.
 */
const sizeClass: Record<ButtonSize, string> = {
    xs: "gesint-btn--xs",
    sm: "gesint-btn--sm",
    md: "",
    lg: "!px-6 !text-base",
};

export function Button({
                           variant = "primary",
                           size = "md",
                           loading = false,
                           leftIcon,
                           rightIcon,
                           className,
                           children,
                           disabled,
                           readOnlySafe = false,
                           type = "button",
                           ...props
                       }: ButtonProps) {
    const iconOnly = !children && (leftIcon || rightIcon);
    // Botao de acao dentro de formulario so de consulta fica desativado (ver FormReadOnlyProvider), menos os de
    // consulta (`readOnlySafe`).
    const formReadOnly = useFormReadOnly();

    return (
        <button
            type={type}
            className={clsx(
                "gesint-btn",
                variantClass[variant],
                sizeClass[size],
                iconOnly && "gesint-btn--icon-only",
                className,
            )}
            disabled={disabled || loading || (formReadOnly && !readOnlySafe)}
            {...props}
        >
            {loading && <span className="gesint-spinner" aria-hidden/>}
            {!loading && leftIcon}
            {children}
            {!loading && rightIcon}
        </button>
    );
}
