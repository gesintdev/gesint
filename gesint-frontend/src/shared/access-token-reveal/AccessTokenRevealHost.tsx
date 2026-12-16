"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
    useAccessTokenRevealStore,
} from "@/shared/access-token-reveal/access-token-reveal.store";
import { Copy, KeyRound } from "@/shared/components/icons";
import { AlertDialogPanel } from "@/shared/components/ui/AlertDialogPanel";
import { Button } from "@/shared/components/ui/Button";

const CLOSE_AFTER_COPY_MS = 900;

export function AccessTokenRevealHost() {
    const current = useAccessTokenRevealStore((s) => s.current);
    const dismiss = useAccessTokenRevealStore((s) => s.dismiss);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [copying, setCopying] = useState(false);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (current) {
            setCopying(false);
            if (!dialog.open) dialog.showModal();
            return;
        }
        if (dialog.open) dialog.close();
    }, [current]);

    const handleClose = () => {
        dismiss();
        dialogRef.current?.close();
    };

    const handleCopy = async () => {
        if (!current || copying) return;
        setCopying(true);
        try {
            await navigator.clipboard.writeText(current.token);
            toast.success("Código copiado");
            window.setTimeout(() => {
                handleClose();
            }, CLOSE_AFTER_COPY_MS);
        } catch {
            setCopying(false);
            toast.error("Não foi possível copiar o código.");
        }
    };

    const title = current?.context === "create" ? "Usuário cadastrado" : "Novo código gerado";

    return (
        <dialog
            ref={dialogRef}
            className="system-alert-modal"
            aria-labelledby={current ? "access-token-reveal-title" : undefined}
            aria-describedby={current ? "access-token-reveal-message" : undefined}
            onCancel={(e) => {
                e.preventDefault();
                if (!copying) handleClose();
            }}
            onClose={() => {
                if (useAccessTokenRevealStore.getState().current && !copying) handleClose();
            }}
            onClick={(e) => {
                if (e.target === dialogRef.current && !copying) handleClose();
            }}
        >
            {current ? (
                <AlertDialogPanel
                    tone="info"
                    icon={KeyRound}
                    title={title}
                    titleId="access-token-reveal-title"
                    message="O código também foi enviado para o e-mail do usuário. Ele vale por 7 dias e só funciona com esse e-mail. Não será exibido novamente: se perder, use Gerar novo código."
                    messageId="access-token-reveal-message"
                    onClose={handleClose}
                    closeDisabled={copying}
                    actions={
                        <>
                            <Button variant="outline" size="sm" disabled={copying} onClick={() => handleClose()}>
                                Fechar
                            </Button>
                            <Button
                                variant="primary"
                                size="sm"
                                leftIcon={<Copy className="size-4" />}
                                loading={copying}
                                onClick={() => void handleCopy()}
                            >
                                Copiar código
                            </Button>
                        </>
                    }
                >
                    <span className="gesint-label">Código de acesso</span>
                    <code className="gesint-alert-dialog__token">{current.token}</code>
                </AlertDialogPanel>
            ) : null}
        </dialog>
    );
}
