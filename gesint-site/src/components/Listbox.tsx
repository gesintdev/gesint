"use client";

import {AnimatePresence, motion} from "framer-motion";
import {useCallback, useEffect, useId, useRef, useState, type KeyboardEvent} from "react";

import {EASE} from "@/components/motion";
import {useDismiss} from "@/lib/use-dismiss";

export type ListboxOption = {value: string; label: string};

type ListboxProps = {
    options: ListboxOption[];
    /** Nome do campo no formulário: o valor vai num `<input type="hidden">`. */
    name?: string;
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    /** Texto do botão enquanto o valor está vazio (mesmo com uma opção vazia, como "Todas", na lista). */
    placeholder?: string;
    required?: boolean;
    id?: string;
    "aria-label"?: string;
    /**
     * `field`: caixa de formulário (50px, borda); `bare`: sem borda, dentro de outra caixa (a barra de busca);
     * `compact`: pequeno, para controles de lista (ordenação).
     */
    variant?: "field" | "bare" | "compact";
    /** Colunas da lista (ex.: as 27 UFs em grade). */
    columns?: number;
    align?: "start" | "end";
    className?: string;
};

/**
 * Seletor do site no lugar do `<select>` nativo: um botão que abre uma lista no visual dos menus do site.
 * Teclado completo (setas, Home/End, Enter, Esc e busca pela primeira letra), foco fica no botão
 * (`aria-activedescendant`). Funciona em formulário comum pelo `name`; `required` usa a validação do navegador.
 */
export function Listbox({
    options,
    name,
    value,
    defaultValue = "",
    onValueChange,
    placeholder = "Selecione",
    required,
    id,
    "aria-label": ariaLabel,
    variant = "field",
    columns = 1,
    align = "start",
    className = "",
}: ListboxProps) {
    const autoId = useId();
    const buttonId = id ?? `${autoId}-button`;
    const listId = `${autoId}-list`;
    const rootRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const [draft, setDraft] = useState(defaultValue);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const current = value ?? draft;
    const selectedIndex = options.findIndex((option) => option.value === current);
    const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

    const close = useCallback(() => setOpen(false), []);
    useDismiss(open, rootRef, close);

    const openList = (index = selectedIndex) => {
        setActive(index >= 0 ? index : 0);
        setOpen(true);
    };

    const choose = (index: number) => {
        const option = options[index];
        if (!option) return;
        if (value === undefined) setDraft(option.value);
        onValueChange?.(option.value);
        setOpen(false);
        buttonRef.current?.focus();
    };

    // A opção ativa sempre visível na lista.
    useEffect(() => {
        if (!open || active < 0) return;
        listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({block: "nearest"});
    }, [open, active]);

    const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        const last = options.length - 1;
        const step = (delta: number) => {
            event.preventDefault();
            if (!open) return openList();
            setActive((index) => Math.min(last, Math.max(0, index + delta)));
        };
        switch (event.key) {
            case "ArrowDown":
                return step(1);
            case "ArrowUp":
                return step(-1);
            case "ArrowRight":
                if (columns > 1 && open) step(1);
                return;
            case "ArrowLeft":
                if (columns > 1 && open) step(-1);
                return;
            case "Home":
                if (!open) return;
                event.preventDefault();
                return setActive(0);
            case "End":
                if (!open) return;
                event.preventDefault();
                return setActive(last);
            case "Enter":
            case " ":
                event.preventDefault();
                if (open) choose(active);
                else openList();
                return;
            case "Escape":
                if (open) event.preventDefault();
                return setOpen(false);
            case "Tab":
                return setOpen(false);
        }
        // Primeira letra: vai para a próxima opção que começa com ela.
        if (event.key.length === 1 && /\S/.test(event.key)) {
            const letter = event.key.toLocaleLowerCase("pt-BR");
            const start = open ? active : selectedIndex;
            for (let offset = 1; offset <= options.length; offset++) {
                const index = (start + offset + options.length) % options.length;
                if (options[index].label.toLocaleLowerCase("pt-BR").startsWith(letter)) {
                    if (open) setActive(index);
                    else choose(index);
                    break;
                }
            }
        }
    };

    return (
        <div ref={rootRef} className={`site-listbox site-listbox--${variant} ${className}`}>
            <button
                ref={buttonRef}
                id={buttonId}
                type="button"
                role="combobox"
                aria-label={ariaLabel}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={listId}
                aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
                data-open={open || undefined}
                data-empty={!selected || selected.value === "" || undefined}
                className="site-listbox__trigger"
                onClick={() => (open ? setOpen(false) : openList())}
                onKeyDown={onKeyDown}
            >
                <span className="truncate">{selected && selected.value !== "" ? selected.label : placeholder}</span>
                <svg aria-hidden viewBox="0 0 20 20" className="site-listbox__chevron" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="m6 8 4 4 4-4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
            </button>

            {name ? <input type="hidden" name={name} value={current}/> : null}
            {required ? (
                // Só para a validação nativa do formulário: invisível, fora da ordem do Tab, foca o botão.
                <input
                    tabIndex={-1}
                    aria-hidden
                    required
                    value={current}
                    onChange={() => undefined}
                    onFocus={() => buttonRef.current?.focus()}
                    className="pointer-events-none absolute bottom-0 left-1/2 h-px w-px opacity-0"
                />
            ) : null}

            <AnimatePresence>
                {open ? (
                    <motion.ul
                        ref={listRef}
                        id={listId}
                        role="listbox"
                        aria-labelledby={buttonId}
                        initial={{opacity: 0, y: -4, scale: 0.98}}
                        animate={{opacity: 1, y: 0, scale: 1}}
                        exit={{opacity: 0, y: -4, scale: 0.98}}
                        transition={{duration: 0.18, ease: EASE}}
                        data-align={align}
                        data-grid={columns > 1 || undefined}
                        className="site-listbox__panel"
                        // Em colunas, a lista tem largura própria (cada coluna com 76px), não a do botão.
                        style={columns > 1 ? {gridTemplateColumns: `repeat(${columns}, 76px)`} : undefined}
                    >
                        {options.map((option, index) => (
                            <li
                                key={option.value || "__empty"}
                                id={`${listId}-${index}`}
                                role="option"
                                data-index={index}
                                aria-selected={option.value === current}
                                data-active={index === active || undefined}
                                data-wide={(columns > 1 && option.value === "") || undefined}
                                className="site-listbox__option"
                                onPointerMove={() => setActive(index)}
                                onPointerDown={(event) => event.preventDefault()}
                                onClick={() => choose(index)}
                            >
                                <span className="truncate">{option.label}</span>
                                {option.value === current ? (
                                    <svg aria-hidden viewBox="0 0 20 20" className="site-listbox__check" fill="none" stroke="currentColor" strokeWidth="1.8">
                                        <path d="m5 10.5 3.2 3L15 7" strokeLinecap="round" strokeLinejoin="round"/>
                                    </svg>
                                ) : null}
                            </li>
                        ))}
                    </motion.ul>
                ) : null}
            </AnimatePresence>
        </div>
    );
}
