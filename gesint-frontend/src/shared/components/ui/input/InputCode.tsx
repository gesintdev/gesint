"use client";

import { type ClipboardEvent, type KeyboardEvent, useEffect, useLayoutEffect, useRef } from "react";

export type InputCodeProps = {
    value: string;
    onValueChange: (value: string) => void;
    /** Chamado quando a última caixa é preenchida (digitando, colando ou pelo preenchimento do celular). */
    onComplete?: (code: string) => void;
    length?: number;
    disabled?: boolean;
    invalid?: boolean;
    autoFocus?: boolean;
    label?: string;
};

function digitsOf(text: string, length: number): string {
    return text.replace(/\D/g, "").slice(0, length);
}

/**
 * Código numérico enviado por e-mail, uma caixa por número.
 *
 * Aceita colar o código inteiro em qualquer caixa e o preenchimento automático do celular
 * (`autocomplete="one-time-code"` na primeira caixa). Backspace numa caixa vazia volta para a anterior.
 */
export function InputCode({
    value,
    onValueChange,
    onComplete,
    length = 6,
    disabled,
    invalid,
    autoFocus,
    label = "Código de confirmação",
}: InputCodeProps) {
    const boxes = useRef<Array<HTMLInputElement | null>>([]);
    const rendered = digitsOf(value, length);
    // Valor mais recente, mesmo antes do React renderizar: digitação rápida e a troca de foco leem daqui.
    const latest = useRef(rendered);
    useLayoutEffect(() => {
        latest.current = rendered;
    }, [rendered]);

    useEffect(() => {
        if (autoFocus) boxes.current[Math.min(rendered.length, length - 1)]?.focus();
        // Só na montagem: depois disso o foco acompanha a digitação.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Saindo do estado desabilitado (código conferido com erro, por exemplo), o foco volta para a primeira caixa vazia.
    const wasDisabled = useRef(disabled);
    useEffect(() => {
        if (wasDisabled.current && !disabled) boxes.current[Math.min(latest.current.length, length - 1)]?.focus();
        wasDisabled.current = disabled;
    }, [disabled, length]);

    function commit(next: string, focusIndex: number) {
        const clean = digitsOf(next, length);
        const previous = latest.current;
        latest.current = clean;
        onValueChange(clean);
        boxes.current[Math.min(focusIndex, length - 1)]?.focus();
        if (clean.length === length && clean !== previous) onComplete?.(clean);
    }

    function fillFrom(index: number, typed: string) {
        const incoming = digitsOf(typed, length);
        if (!incoming) return;
        const digits = latest.current;
        // Um número troca só esta caixa; vários (colar, autofill) preenchem a partir dela.
        const next = (digits.slice(0, index) + incoming + digits.slice(index + incoming.length)).slice(0, length);
        commit(next, index + incoming.length);
    }

    function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
        const digits = latest.current;
        if (event.key === "Backspace") {
            event.preventDefault();
            if (digits[index]) {
                commit(digits.slice(0, index) + digits.slice(index + 1), index);
            } else if (index > 0) {
                commit(digits.slice(0, index - 1) + digits.slice(index), index - 1);
            }
        } else if (event.key === "ArrowLeft" && index > 0) {
            event.preventDefault();
            boxes.current[index - 1]?.focus();
        } else if (event.key === "ArrowRight" && index < length - 1) {
            event.preventDefault();
            boxes.current[index + 1]?.focus();
        }
    }

    function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
        event.preventDefault();
        fillFrom(index, event.clipboardData.getData("text"));
    }

    return (
        <div
            role="group"
            aria-label={label}
            className={`gesint-code-input${invalid ? " gesint-code-input--invalid" : ""}`}
        >
            {Array.from({ length }, (_, index) => (
                <input
                    key={index}
                    ref={(element) => {
                        boxes.current[index] = element;
                    }}
                    className="gesint-code-input__box"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    aria-label={`${label}: número ${index + 1} de ${length}`}
                    aria-invalid={invalid || undefined}
                    disabled={disabled}
                    value={rendered[index] ?? ""}
                    // Caixas depois da primeira vazia não recebem foco pelo clique: o número entra na ordem.
                    onFocus={(event) => {
                        if (index > latest.current.length) boxes.current[latest.current.length]?.focus();
                        else event.currentTarget.select();
                    }}
                    onChange={(event) => {
                        const typed = event.target.value;
                        // Caixa já preenchida e cursor sem seleção: fica só o número recém-digitado.
                        if (latest.current[index] && typed.length === 2) {
                            const caret = event.target.selectionStart ?? typed.length;
                            fillFrom(index, typed.charAt(Math.max(0, caret - 1)));
                            return;
                        }
                        fillFrom(index, typed);
                    }}
                    onKeyDown={(event) => handleKeyDown(index, event)}
                    onPaste={(event) => handlePaste(index, event)}
                />
            ))}
        </div>
    );
}
