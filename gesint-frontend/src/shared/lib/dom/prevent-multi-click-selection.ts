import type {MouseEvent} from "react";

const EDITABLE_TARGET = "input, textarea, select, [contenteditable='true']";

/**
 * Use em `onMouseDown` de quem tem ação de duplo clique: o segundo clique não seleciona a palavra
 * sob o cursor. A seleção por clique e arraste continua funcionando, e campos editáveis ficam de fora.
 */
export function preventMultiClickSelection(event: MouseEvent<Element>) {
    if (event.detail < 2) return;
    const target = event.target as Element | null;
    if (target?.closest?.(EDITABLE_TARGET)) return;
    event.preventDefault();
}
