"use client";

import clsx from "clsx";
import { forwardRef } from "react";

import { Check } from "@/shared/components/icons";
import type { SelectItem } from "@/shared/components/ui/input/select-item.types";

type InputSelectPanelProps = {
    listId: string;
    items: SelectItem[];
    activeIndex: number;
    selectedValue?: string;
    onPick: (item: SelectItem) => void;
    onHighlight: (index: number) => void;
    emptyMessage?: string;
    /** Quebra o texto do item. O valor fechado do campo continua em uma linha. */
    wrapItems?: boolean;
    footer?: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
};

export const InputSelectPanel = forwardRef<HTMLDivElement, InputSelectPanelProps>(function InputSelectPanel(
    {
        listId,
        items,
        activeIndex,
        selectedValue,
        onPick,
        onHighlight,
        emptyMessage = "Nenhum item encontrado",
        wrapItems = false,
        footer,
        className,
        style,
    },
    ref,
) {
    return (
        <div
            ref={ref}
            className={clsx("surface-popover absolute z-50 mt-1 w-full overflow-hidden", className)}
            style={style}
        >
            {items.length === 0 ? (
                <p className="px-3 py-2.5 text-xs text-base-content/50">{emptyMessage}</p>
            ) : (
                <ul id={listId} role="listbox" className="max-h-60 overflow-y-auto p-1 flex flex-col gap-1">
                    {items.map((item, index) => {
                        const selected = item.value === selectedValue;
                        const active = index === activeIndex;
                        return (
                            <li
                                key={item.value}
                                role="option"
                                aria-selected={selected}
                                aria-disabled={item.disabled}
                                id={`${listId}-opt-${index}`}
                                className={clsx(
                                    "gesint-listbox-option",
                                    item.disabled && "pointer-events-none opacity-45",
                                    item.emphasized && "gesint-listbox-option--emphasized",
                                    active && "gesint-listbox-option--active",
                                    selected && "gesint-listbox-option--selected",
                                )}
                                onMouseEnter={() => onHighlight(index)}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => !item.disabled && onPick(item)}
                            >
                                <span className="min-w-0 flex-1">
                                    {wrapItems ? (
                                        <span className="gesint-listbox-option__wrap">
                                            {item.marker ? (
                                                <span className="gesint-listbox-option__marker">{item.marker}</span>
                                            ) : null}
                                            <span className="gesint-listbox-option__text">
                                                {item.description || item.label}
                                            </span>
                                        </span>
                                    ) : (
                                        <>
                                            <span className="block truncate font-medium">{item.label}</span>
                                            {item.description && (
                                                <span className="mt-0.5 block truncate text-[11px] text-base-content/50">
                                                    {item.description}
                                                </span>
                                            )}
                                        </>
                                    )}
                                </span>
                                {item.badge ? (
                                    <span className="gesint-listbox-option__badge shrink-0">{item.badge}</span>
                                ) : null}
                                {selected && <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />}
                            </li>
                        );
                    })}
                </ul>
            )}
            {footer}
        </div>
    );
});
