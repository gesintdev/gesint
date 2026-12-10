"use client";

import { useEffect, useRef } from "react";

import { AlertDialogPanel } from "@/shared/components/ui/AlertDialogPanel";
import { Button } from "@/shared/components/ui/Button";
import { useSystemAlertStore } from "@/shared/system-alert/system-alert.store";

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
                        )
                    }
                />
            ) : null}
        </dialog>
    );
}
