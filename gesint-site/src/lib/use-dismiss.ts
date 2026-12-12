"use client";

import {useEffect, type RefObject} from "react";

/** Fecha um menu aberto com Esc ou clique fora de `rootRef`. */
export function useDismiss(open: boolean, rootRef: RefObject<HTMLElement | null>, onDismiss: () => void) {
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onDismiss();
        };
        const onPointer = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) onDismiss();
        };
        window.addEventListener("keydown", onKey);
        window.addEventListener("pointerdown", onPointer);
        return () => {
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("pointerdown", onPointer);
        };
    }, [open, rootRef, onDismiss]);
}
