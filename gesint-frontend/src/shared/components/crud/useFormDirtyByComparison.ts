"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

/**
 * Forma canônica para comparar formulários: ordem de chaves não importa, e `null`, `undefined`,
 * texto vazio e lista vazia valem o mesmo ("sem valor"). Número e texto numérico também, porque
 * os campos devolvem texto.
 */
function normalize(value: unknown): unknown {
    if (value == null) return undefined;
    if (typeof value === "string") return value === "" ? undefined : value;
    if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
        return String(value);
    }
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) {
        const items = value.map(normalize);
        return items.length === 0 ? undefined : items;
    }
    if (typeof value === "object") {
        const entries = Object.keys(value as Record<string, unknown>)
            .sort()
            .map((key) => [key, normalize((value as Record<string, unknown>)[key])] as const)
            .filter(([, item]) => item !== undefined);
        return entries.length === 0 ? undefined : Object.fromEntries(entries);
    }
    return undefined;
}

function serialize(value: unknown): string {
    return JSON.stringify(normalize(value)) ?? "";
}

const USER_INTERACTION_EVENTS = ["pointerdown", "keydown", "paste", "drop"] as const;

/**
 * Compara o formulário com o estado em que ele estava quando a pessoa começou a mexer.
 *
 * O formulário só fica sujo depois de uma ação de verdade (clique, tecla, colar, soltar arquivo):
 * valores padrão que a tela aplica sozinha ao abrir (filial, data de hoje, opção inicial de um
 * select, registro carregado) entram na referência e não contam como edição. Desfazer a edição
 * volta a deixar o formulário limpo. A referência recomeça quando a `baseline` muda (outro
 * registro, registro salvo e recarregado).
 */
export function useFormDirtyByComparison<T>(current: T, baseline: T | null | undefined): boolean {
    const currentKey = useMemo(() => serialize(current), [current]);
    const baselineKey = baseline == null ? null : serialize(baseline);

    const currentKeyRef = useRef(currentKey);
    useLayoutEffect(() => {
        currentKeyRef.current = currentKey;
    }, [currentKey]);

    const [reference, setReference] = useState<{ baselineKey: string | null; formKey: string } | null>(null);
    const activeReference = reference != null && reference.baselineKey === baselineKey ? reference : null;
    const waitingInteraction = baselineKey != null && activeReference == null;

    useEffect(() => {
        if (!waitingInteraction) return;
        // Captura: roda antes do handler do campo, então guarda o valor de antes da edição.
        const capture = (event: Event) => {
            if (!event.isTrusted) return;
            setReference({ baselineKey, formKey: currentKeyRef.current });
        };
        USER_INTERACTION_EVENTS.forEach((type) => document.addEventListener(type, capture, true));
        return () => {
            USER_INTERACTION_EVENTS.forEach((type) => document.removeEventListener(type, capture, true));
        };
    }, [baselineKey, waitingInteraction]);

    if (baselineKey == null || activeReference == null) return false;
    return currentKey !== activeReference.formKey;
}
