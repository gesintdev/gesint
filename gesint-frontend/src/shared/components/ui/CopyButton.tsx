"use client";

import clsx from "clsx";
import {type MouseEvent, useEffect, useRef, useState} from "react";
import {toast} from "sonner";

import {Check, Copy} from "@/shared/components/icons";
import {Button} from "@/shared/components/ui/Button";

const COPIED_FEEDBACK_MS = 1500;

export type CopyButtonProps = {
    /** Texto enviado para a área de transferência. */
    value: string;
    /** Nome do dado no `title`/`aria-label` (ex.: "CPF"). */
    label?: string;
    className?: string;
};

const stopPropagation = (event: MouseEvent) => event.stopPropagation();

/**
 * Botão pequeno de copiar ao lado de um dado que fica dentro de algo clicável (linha de grid, card).
 * Não deixa o clique chegar na ação de trás.
 */
export function CopyButton({value, label, className}: CopyButtonProps) {
    const [copied, setCopied] = useState(false);
    const timerRef = useRef<number | null>(null);

    useEffect(
        () => () => {
            if (timerRef.current != null) window.clearTimeout(timerRef.current);
        },
        [],
    );

    const handleClick = async (event: MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            if (timerRef.current != null) window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
        } catch {
            toast.error("Não foi possível copiar.");
        }
    };

    const title = copied ? "Copiado" : label ? `Copiar ${label}` : "Copiar";

    return (
        <Button
            variant="ghost"
            size="sm"
            className={clsx("gesint-copy-btn", copied && "gesint-copy-btn--copied", className)}
            leftIcon={copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            title={title}
            aria-label={title}
            onClick={handleClick}
            onDoubleClick={stopPropagation}
            onMouseDown={stopPropagation}
        />
    );
}
