"use client";

import { useEffect, useRef, useState } from "react";

import { AlertDialogPanel } from "@/shared/components/ui/AlertDialogPanel";
import { Button } from "@/shared/components/ui/Button";
import { useSystemAlertStore } from "@/shared/system-alert/system-alert.store";

/**
 * Botão de confirmar. Com `lockSeconds`, fica travado e mostra a contagem até liberar (ação crítica).
 * Montado com `key` do alerta: cada diálogo recomeça a contagem.
 */
function SystemAlertConfirmButton({
    label,
    destructive,
    lockSeconds,
    onConfirm,
}: {
    label: string;
    destructive?: boolean;
    lockSeconds?: number;
    onConfirm: () => void;
}) {
    const [remaining, setRemaining] = useState(lockSeconds ?? 0);

    useEffect(() => {
        if (remaining <= 0) return;
        const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000);
        return () => window.clearTimeout(timer);
    }, [remaining]);

    const locked = remaining > 0;
    return (
        <Button
            variant={destructive ? "danger" : "primary"}
            size="sm"
            disabled={locked}
            aria-live="polite"
            title={locked ? `Leia a mensagem. O botão libera em ${remaining} s.` : undefined}
            className="tabular-nums"
            onClick={onConfirm}
        >
            {locked ? `${label} (${remaining})` : label}
        </Button>
    );
}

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
            {current ? (
                <AlertDialogPanel
                    tone={current.variant}
                    title={current.title}
                    titleId="system-alert-title"
                    message={current.message}
                    messageId="system-alert-message"
                    onClose={() => handleClose(false)}
                    actions={
                        isConfirm ? (
                            <>
                                <Button variant="outline" size="sm" onClick={() => handleClose(false)}>
                                    {current.cancelLabel}
                                </Button>
                                <SystemAlertConfirmButton
                                    key={current.id}
                                    label={current.confirmLabel}
                                    destructive={current.destructive}
                                    lockSeconds={current.lockSeconds}
                                    onConfirm={() => handleClose(true)}
                                />
                            </>
                        ) : (
                            <Button variant="primary" size="sm" onClick={() => handleClose(true)}>
                                {current.dismissLabel}
                            </Button>
                        )
                    }
                />
            ) : null}
        </dialog>
    );
}
