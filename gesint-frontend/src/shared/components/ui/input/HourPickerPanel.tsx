"use client";

import clsx from "clsx";
import { forwardRef, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/shared/components/ui/Button";
import { useAnchoredPanelPosition } from "@/shared/components/ui/input/popover-placement";
import { usePopoverPortalRoot } from "@/shared/components/ui/input/popover-portal";
import { joinTime, splitTime } from "@/shared/lib/input/date";
import { HOUR_ITEMS, MINUTE_ITEMS } from "@/shared/lib/input/time";

/** Campo vazio abre marcado no horário atual; com valor, no próprio valor. */
function initialParts(value: string): { hour: string; minute: string } {
    const { hour, minute } = splitTime(value);
    if (hour && minute) return { hour, minute };
    const now = new Date();
    return {
        hour: String(now.getHours()).padStart(2, "0"),
        minute: String(now.getMinutes()).padStart(2, "0"),
    };
}

type HourPickerPanelProps = {
    value: string;
    onPick: (time: string) => void;
    /** Fecha sem alterar o valor (botão Cancelar). */
    onCancel: () => void;
    anchorRef: React.RefObject<HTMLElement | null>;
    /**
     * `start` — borda esquerda do painel alinhada à esquerda do âncora (padrão).
     * `end` — borda direita do painel alinhada à direita do âncora (abre para a esquerda).
     */
    align?: "start" | "end";
};

export const HourPickerPanel = forwardRef<HTMLDivElement, HourPickerPanelProps>(function HourPickerPanel(
    { value, onPick, onCancel, anchorRef, align = "start" },
    ref,
) {
    const [draftHour, setDraftHour] = useState(() => initialParts(value).hour);
    const [draftMinute, setDraftMinute] = useState(() => initialParts(value).minute);
    const portalRoot = usePopoverPortalRoot();
    const panelRef = useRef<HTMLDivElement>(null);
    const box = useAnchoredPanelPosition(true, anchorRef, panelRef, {
        gap: 6,
        align,
        width: "anchor",
        minWidth: 220,
        fallbackHeight: 330,
    });
    const setRef = (node: HTMLDivElement | null) => {
        panelRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
    };

    useEffect(() => {
        const { hour, minute } = initialParts(value);
        setDraftHour(hour);
        setDraftMinute(minute);
    }, [value]);

    if (!portalRoot) return null;

    /* Hora e minuto só marcam; o valor entra no Aplicar, para dar tempo de escolher os dois. */
    const apply = () => {
        const next = joinTime(draftHour, draftMinute);
        if (next) onPick(next);
    };

    return createPortal(
        <div
            ref={setRef}
            className="gesint-hour-picker-panel surface-popover fixed z-200 overflow-hidden"
            style={{
                position: "fixed",
                top: box.top,
                left: box.left,
                width: box.width,
                maxHeight: box.maxHeight ?? undefined,
                overflowY: box.maxHeight != null ? "auto" : undefined,
            }}
            role="dialog"
            aria-label="Selecionar hora"
        >
            <div className="grid grid-cols-2 gap-px bg-[var(--gesint-border-subtle)]">
                <TimeColumn
                    label="Hora"
                    items={HOUR_ITEMS}
                    value={draftHour}
                    onPick={setDraftHour}
                />
                <TimeColumn
                    label="Minuto"
                    items={MINUTE_ITEMS}
                    value={draftMinute}
                    onPick={setDraftMinute}
                />
            </div>
            <div className="gesint-hour-picker-panel__footer">
                <Button type="button" variant="outline" size="sm" onClick={onCancel}>
                    Cancelar
                </Button>
                <Button type="button" size="sm" onClick={apply}>
                    Aplicar
                </Button>
            </div>
        </div>,
        portalRoot,
    );
});
function TimeColumn({
    label,
    items,
    value,
    onPick,
}: {
    label: string;
    items: { value: string; label: string }[];
    value: string;
    onPick: (v: string) => void;
}) {
    const listRef = useRef<HTMLUListElement>(null);

    /* Centraliza o item marcado só ao abrir (senão 14h fica fora da área visível); clicar não rola. */
    useEffect(() => {
        const list = listRef.current;
        const active = list?.querySelector<HTMLElement>("[aria-selected='true']");
        if (!list || !active) return;
        list.scrollTop = active.offsetTop - (list.clientHeight - active.offsetHeight) / 2;
    }, []);

    return (
        <div className="flex max-h-48 flex-col bg-[var(--color-base-100)]">
            <p className="shrink-0 border-b border-[var(--gesint-border-subtle)] px-2 py-1.5 text-center text-[10px] font-semibold uppercase tracking-wide text-base-content/50">
                {label}
            </p>
            <ul ref={listRef} className="relative overflow-y-auto py-1" role="listbox" aria-label={label}>
                {items.map((item) => {
                    const active = item.value === value;
                    return (
                        <li key={item.value}>
                            <button
                                type="button"
                                role="option"
                                aria-selected={active}
                                className={clsx(
                                    "w-full px-3 py-1.5 text-center text-sm transition-colors",
                                    active ? "bg-primary font-semibold text-primary-content" : "hover:bg-base-200",
                                )}
                                onClick={() => onPick(item.value)}
                            >
                                {item.label}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
