"use client";

import clsx from "clsx";
import type { ReactNode } from "react";

import { AlertCircle, AlertTriangle, type AppIcon, CheckCircle2, Info, X } from "@/shared/components/icons";
import { LineContainer } from "@/shared/components/ui/line-container/LineContainer";

export type AlertDialogTone = "info" | "success" | "warning" | "error";

const TONE_ICON: Record<AlertDialogTone, AppIcon> = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    error: AlertCircle,
};

type AlertDialogPanelProps = {
    tone: AlertDialogTone;
    /** Troca o ícone padrão do tom (ex.: chave no token de acesso). */
    icon?: AppIcon;
    title: ReactNode;
    titleId: string;
    message?: ReactNode;
    messageId?: string;
    /** Conteúdo extra abaixo da descrição, na mesma coluna do texto. */
    children?: ReactNode;
    /** Botões; ficam à direita num `LineContainer`. */
    actions: ReactNode;
    onClose: () => void;
    closeDisabled?: boolean;
};

/**
 * Cartão de alerta dentro de um `<dialog className="system-alert-modal">`:
 * ícone no tom alinhado ao título, descrição, X no canto e ações à direita.
 * Usado pelo `SystemAlertHost` e pelo modal de token de acesso.
 */
export function AlertDialogPanel({
    tone,
    icon,
    title,
    titleId,
    message,
    messageId,
    children,
    actions,
    onClose,
    closeDisabled = false,
}: AlertDialogPanelProps) {
    const Icon = icon ?? TONE_ICON[tone];

    return (
        <div
            className={clsx("gesint-modal-panel gesint-alert-dialog", `gesint-alert-dialog--${tone}`)}
            // Foco inicial no cartão (sem anel visível); Tab segue para o X e as ações.
            tabIndex={-1}
            autoFocus
        >
            <div className="gesint-alert-dialog__body">
                <span className="gesint-alert-dialog__icon">
                    <Icon className="size-5" strokeWidth={2} />
                </span>
                <div className="gesint-alert-dialog__content">
                    <h3 id={titleId} className="gesint-alert-dialog__title">
                        {title}
                    </h3>
                    {message ? (
                        <p id={messageId} className="gesint-alert-dialog__message">
                            {message}
                        </p>
                    ) : null}
                    {children ? <div className="gesint-alert-dialog__extra">{children}</div> : null}
                </div>
                <button
                    type="button"
                    className="gesint-btn gesint-btn--ghost gesint-btn--icon-only gesint-btn--sm gesint-alert-dialog__close"
                    aria-label="Fechar"
                    disabled={closeDisabled}
                    onClick={onClose}
                >
                    <X className="size-4" />
                </button>
            </div>
            <div className="gesint-alert-dialog__actions">
                <LineContainer>{actions}</LineContainer>
            </div>
        </div>
    );
}
