"use client";

import clsx from "clsx";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ChevronDown, Loader2 } from "@/shared/components/icons";
import { useFieldDisabled } from "@/shared/components/ui/FormReadOnly";
import { canClearOptionalField, FieldClearButton } from "@/shared/components/ui/input/FieldClearButton";
import type { InputFieldChromeProps } from "@/shared/components/ui/input/input-field.types";
import { fieldClass, InputFieldChrome } from "@/shared/components/ui/input/InputFieldChrome";
import { InputSelectPanel } from "@/shared/components/ui/input/InputSelectPanel";
import { useAnchoredPanelPosition } from "@/shared/components/ui/input/popover-placement";
import { usePopoverPortalRoot } from "@/shared/components/ui/input/popover-portal";
import type { SelectItem, SelectSearchFn } from "@/shared/components/ui/input/select-item.types";
import { useClickOutside, useListboxKeyboard } from "@/shared/components/ui/input/use-listbox-keyboard";

const MAX_VISIBLE = 6;
const REMOTE_MIN_CHARS = 2;
const DEBOUNCE_MS = 300;

function normalizeText(value: string): string {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

function filterItems(items: SelectItem[], query: string, limit: number): SelectItem[] {
    const q = normalizeText(query.trim());
    if (!q) return items.slice(0, limit);
    return items
        .filter(
            (item) =>
                normalizeText(item.label).includes(q) ||
                (item.description ? normalizeText(item.description).includes(q) : false) ||
                normalizeText(item.value).includes(q),
        )
        .slice(0, limit);
}

function mergeVisibleItems(staticFiltered: SelectItem[], remote: SelectItem[]): SelectItem[] {
    const merged = [...staticFiltered];
    for (const item of remote) {
        if (!merged.some((m) => m.value === item.value)) merged.push(item);
    }
    return merged;
}

export type InputSelectAutocompleteProps = InputFieldChromeProps & {
    items?: SelectItem[];
    onSearch?: SelectSearchFn;
    value?: string;
    /** Rótulo exibido quando o valor selecionado ainda não está na lista carregada. */
    selectedLabel?: string;
    onValueChange: (_value: string, _item?: SelectItem) => void;
    placeholder?: string;
    clearable?: boolean;
    remoteMinChars?: number;
    /** Quantos itens locais mostrar de uma vez. A lista rola quando passa da altura do painel. */
    visibleLimit?: number;
    className?: string;
};

export function InputSelectAutocomplete({
    items: staticItems = [],
    onSearch,
    value,
    selectedLabel,
    onValueChange,
    placeholder = "Selecione ou busque...",
    remoteMinChars = REMOTE_MIN_CHARS,
    visibleLimit = MAX_VISIBLE,
    label,
    hint,
    error,
    required,
    disabled: disabledProp,
    id: idProp,
    wrapperClassName,
    sensitive,
    sensitivePermission,
    className,
}: InputSelectAutocompleteProps) {
    const disabled = useFieldDisabled(disabledProp);
    const autoId = useId();
    const id = idProp ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : autoId);
    const listId = `${id}-listbox`;
    const rootRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [open, setOpen] = useState(false);
    const portalRoot = usePopoverPortalRoot();
    const panelBox = useAnchoredPanelPosition(open, rootRef, panelRef, { gap: 4, fallbackHeight: 240 });
    const [query, setQuery] = useState("");
    const [remoteItems, setRemoteItems] = useState<SelectItem[]>([]);
    const [pickedItem, setPickedItem] = useState<SelectItem | undefined>();
    const [page, setPage] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(false);
    const filteredStatic = useMemo(
        () => filterItems(staticItems, query, visibleLimit),
        [query, staticItems, visibleLimit],
    );
    const visibleItems = useMemo(() => {
        const q = query.trim();
        if (!onSearch || q.length < remoteMinChars) return filteredStatic;
        return mergeVisibleItems(filteredStatic, remoteItems);
    }, [filteredStatic, onSearch, query, remoteItems, remoteMinChars]);
    const selected = useMemo(
        () =>
            staticItems.find((i) => i.value === value) ??
            remoteItems.find((i) => i.value === value) ??
            (pickedItem?.value === value ? pickedItem : undefined) ??
            (value && selectedLabel ? { value, label: selectedLabel } : undefined),
        [pickedItem, remoteItems, selectedLabel, staticItems, value],
    );
    const close = useCallback(() => {
        setOpen(false);
        setQuery("");
    }, []);

    useClickOutside([rootRef, panelRef], close, open);

    const runRemoteSearch = useCallback(
        async (q: string, nextPage: number, append: boolean) => {
            if (!onSearch) return;
            setLoading(true);
            try {
                const result = await onSearch(q, nextPage);
                setRemoteItems((prev) => (append ? [...prev, ...result.items] : result.items));
                setHasMore(result.hasMore);
                setPage(result.page);
            } finally {
                setLoading(false);
            }
        },
        [onSearch],
    );
    const scheduleRemote = useCallback(
        (q: string) => {
            if (!onSearch) return;
            const trimmed = q.trim();
            if (trimmed.length < remoteMinChars) {
                setRemoteItems([]);
                setHasMore(false);
                return;
            }

            if (debounceRef.current) clearTimeout(debounceRef.current);
            debounceRef.current = setTimeout(() => {
                void runRemoteSearch(trimmed, 0, false);
            }, DEBOUNCE_MS);
        },
        [onSearch, remoteMinChars, runRemoteSearch],
    );

    useEffect(() => {
        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, []);

    useEffect(() => {
        if (open) inputRef.current?.select();
    }, [open]);

    const pick = useCallback(
        (item: SelectItem) => {
            setPickedItem(item);
            onValueChange(item.value, item);
            close();
        },
        [close, onValueChange],
    );
    const { activeIndex, setActiveIndex, onKeyDown } = useListboxKeyboard(visibleItems, open, pick, close);
    const openPanel = () => {
        if (disabled || open) return;
        const seed = selected?.label ?? "";
        setQuery(seed);
        setOpen(true);
        scheduleRemote(seed);
    };
    const togglePanel = () => {
        if (disabled) return;
        if (open) {
            close();
            return;
        }
        const seed = selected?.label ?? "";
        setQuery(seed);
        setOpen(true);
        scheduleRemote(seed);
    };
    const handleInputChange = (next: string) => {
        setQuery(next);
        setOpen(true);
        scheduleRemote(next);
    };
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "ArrowDown" && !open) openPanel();
        onKeyDown(e);
    };
    const displayValue = open ? query : (selected?.label ?? "");
    const showRemoteFooter = Boolean(onSearch && query.trim().length >= remoteMinChars && hasMore);
    const footer = showRemoteFooter ? (
        <div className="border-t border-base-300/60 px-3 py-2">
            <button
                type="button"
                className="w-full text-center text-xs font-medium text-primary hover:underline"
                disabled={loading}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void runRemoteSearch(query.trim(), page + 1, true)}
            >
                {loading ? "Carregando..." : "Carregar mais"}
            </button>
        </div>
    ) : null;

    return (
        <InputFieldChrome
            label={label}
            hint={hint}
            error={error}
            required={required}
            disabled={disabled}
            id={id}
            wrapperClassName={wrapperClassName}
            sensitive={sensitive}
            sensitivePermission={sensitivePermission}
        >
            <div ref={rootRef} className="relative">
                <div
                    className={clsx(
                        "gesint-field",
                        fieldClass(disabled, false, Boolean(error)),
                        !value && !open && "gesint-select-trigger--placeholder",
                        className,
                    )}
                >
                    <input
                        ref={inputRef}
                        id={id}
                        type="text"
                        role="combobox"
                        aria-expanded={open}
                        aria-controls={listId}
                        aria-autocomplete="list"
                        disabled={disabled}
                        placeholder={placeholder}
                        value={displayValue}
                        onChange={(e) => handleInputChange(e.target.value)}
                        onFocus={openPanel}
                        onKeyDown={handleKeyDown}
                    />
                    {canClearOptionalField({ required, disabled, loading, value }) ? (
                        <FieldClearButton
                            onClick={() => {
                                setPickedItem(undefined);
                                onValueChange("");
                                setQuery("");
                                setRemoteItems([]);
                            }}
                        />
                    ) : null}
                    {loading && <Loader2 className="size-4 shrink-0 animate-spin text-base-content/35" />}
                    <button
                        type="button"
                        tabIndex={-1}
                        className="text-base-content/40"
                        aria-label="Abrir lista"
                        disabled={disabled}
                        onClick={togglePanel}
                    >
                        <ChevronDown className={clsx("size-4 transition-transform", open && "rotate-180")} />
                    </button>
                </div>
                {open && portalRoot
                    ? createPortal(
                          <InputSelectPanel
                              ref={panelRef}
                              listId={listId}
                              items={visibleItems}
                              activeIndex={activeIndex}
                              selectedValue={value}
                              onPick={pick}
                              onHighlight={setActiveIndex}
                              emptyMessage={loading ? "Buscando..." : "Nenhum item"}
                              footer={footer}
                              className="fixed z-[200]"
                              style={{
                                  position: "fixed",
                                  top: panelBox.top,
                                  left: panelBox.left,
                                  width: panelBox.width,
                                  minWidth: panelBox.width,
                                  margin: 0,
                                  maxHeight: panelBox.maxHeight ?? undefined,
                                  overflowY: panelBox.maxHeight != null ? "auto" : undefined,
                              }}
                          />,
                          portalRoot,
                      )
                    : null}
            </div>
        </InputFieldChrome>
    );
}
