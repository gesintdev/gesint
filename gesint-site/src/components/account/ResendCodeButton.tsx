"use client";

import {useEffect, useState} from "react";

const COOLDOWN_SECONDS = 60;

/** Reenviar o código, liberado 1 minuto depois do último envio (mesmo limite do backend). */
export function ResendCodeButton({sentAt, onResend}: {sentAt: number; onResend: () => Promise<void>}) {
    const [now, setNow] = useState(() => Date.now());
    const [sending, setSending] = useState(false);
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, []);
    const remaining = Math.max(0, COOLDOWN_SECONDS - Math.floor((now - sentAt) / 1000));
    return (
        <button
            type="button"
            disabled={remaining > 0 || sending}
            onClick={async () => {
                setSending(true);
                await onResend();
                setSending(false);
            }}
            className="cursor-pointer text-small font-medium text-brand hover:text-brand-hover disabled:cursor-default disabled:text-muted"
        >
            {remaining > 0 ? `Reenviar código em ${remaining}s` : sending ? "Enviando…" : "Reenviar código"}
        </button>
    );
}
