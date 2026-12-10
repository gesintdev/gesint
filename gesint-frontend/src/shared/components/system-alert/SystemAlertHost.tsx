"use client";

import clsx from "clsx";
import { useEffect, useRef } from "react";

import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "@/shared/components/icons";
import { Button } from "@/shared/components/ui/Button";
import { LineContainer } from "@/shared/components/ui/line-container/LineContainer";
import { useSystemAlertStore } from "@/shared/system-alert/system-alert.store";
import type { SystemAlertVariant } from "@/shared/system-alert/system-alert.types";

const VARIANT_META: Record<SystemAlertVariant, { icon: typeof Info; toneClass: string }> = {
    warning: { icon: AlertTriangle, toneClass: "gesint-alert-dialog--warning" },
    success: { icon: CheckCircle2, toneClass: "gesint-alert-dialog--success" },
    info: { icon: Info, toneClass: "gesint-alert-dialog--info" },
    error: { icon: AlertCircle, toneClass: "gesint-alert-dialog--error" },
};

export function SystemAlertHost() {
    const current = useSystemAlertStore((s) => s.current);
    const dismiss = useSystemAlertStore((s) => s.dismiss);
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (current) {
            if (!dialog.open) dialog.showModal();
            return;
        }

        if (dialog.open) dialog.close();
    }, [current]);

    const handleClose = (confirmed: boolean) => {
        dismiss(confirmed);
        dialogRef.current?.close();
    };
    const meta = current ? VARIANT_META[current.variant] : null;
    const Icon = meta?.icon ?? Info;
    const isConfirm = current?.kind === "confirm";

    return (
        <dialog
            ref={dialogRef}
            className="system-alert-modal"
            aria-labelledby={current ? "system-alert-title" : undefined}
            aria-describedby={current?.message ? "system-alert-message" : undefined}
            onCancel={(e) => {
                e.preventDefault();
                handleClose(false);
            }}
            onClose={() => {
                if (useSystemAlertStore.getState().current) handleClose(false);
            }}
            onClick={(e) => {
                if (e.target === dialogRef.current) handleClose(false);
            }}
        >
            {current && meta ? (
                <div
                    className={clsx("gesint-modal-panel gesint-alert-dialog", meta.toneClass)}
                    // Foco inicial no cartão (sem anel visível); Tab segue para o X e as ações.
                    tabIndex={-1}
                    autoFocus
                >
                    <div className="gesint-alert-dialog__body">
                        <span className="gesint-alert-dialog__icon">
                            <Icon className="size-5" strokeWidth={2} />
                        </span>
                        <div className="gesint-alert-dialog__content">
                            <h3 id="system-alert-title" className="gesint-alert-dialog__title">
                                {current.title}
                            </h3>
                            {current.message ? (
                                <p id="system-alert-message" className="gesint-alert-dialog__message">
                                    {current.message}
                                </p>
                            ) : null}
                        </div>
                        <button
                            type="button"
                            className="gesint-btn gesint-btn--ghost gesint-btn--icon-only gesint-btn--sm gesint-alert-dialog__close"
                            aria-label="Fechar"
                            onClick={() => handleClose(false)}
                        >
                            <X className="size-4" />
                        </button>
                    </div>
                    <div className="gesint-alert-dialog__actions">
                        <LineContainer>
                            {isConfirm ? (
                                <>
                                    <Button variant="outline" size="sm" onClick={() => handleClose(false)}>
                                        {current.cancelLabel}
                                    </Button>
                                    <Button
                                        variant={current.destructive ? "danger" : "primary"}
                                        size="sm"
                                        onClick={() => handleClose(true)}
                                    >
                                        {current.confirmLabel}
                                    </Button>
                                </>
                            ) : (
                                <Button variant="primary" size="sm" onClick={() => handleClose(true)}>
                                    {current.dismissLabel}
                                </Button>
                            )}
                        </LineContainer>
                    </div>
                </div>
            ) : null}
        </dialog>
    );
}
