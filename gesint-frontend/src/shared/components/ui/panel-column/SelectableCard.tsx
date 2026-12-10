import clsx from "clsx";
import type { MouseEventHandler, ReactNode } from "react";

import type { AppIcon } from "@/shared/components/icons";

type SelectableCardProps = {
    /** Sem ícone, o card mostra só título e apoio (ex.: itens de uma lista de perfis). */
    icon?: AppIcon;
    title: ReactNode;
    /** Linha de apoio abaixo do título (sigla, contagem…). */
    meta?: ReactNode;
    /** Conteúdo à direita (contador, indicador). */
    trailing?: ReactNode;
    active?: boolean;
    disabled?: boolean;
    /** Texto do tooltip nativo. */
    hint?: string;
    onSelect: () => void;
    /** Duplo clique (ex.: abrir o cadastro do item). */
    onOpen?: () => void;
    onMouseDown?: MouseEventHandler<HTMLButtonElement>;
};

/**
 * Card selecionável das colunas mestre-detalhe (sistema, filial): ícone, título, apoio e
 * indicador. Visual e espaçamento centralizados em `.gesint-selectable-card`.
 */
export function SelectableCard({
    icon: Icon,
    title,
    meta,
    trailing,
    active = false,
    disabled = false,
    hint,
    onSelect,
    onOpen,
    onMouseDown,
}: SelectableCardProps) {
    return (
        <button
            type="button"
            title={hint}
            disabled={disabled}
            aria-pressed={active}
            onClick={onSelect}
            onDoubleClick={onOpen}
            onMouseDown={onMouseDown}
            className={clsx("gesint-selectable-card group", active && "gesint-selectable-card--active")}
        >
            {Icon ? (
                <span className="gesint-selectable-card__icon">
                    <Icon className="size-5" strokeWidth={2} />
                </span>
            ) : null}
            <span className="min-w-0 flex-1">
                <span className="gesint-selectable-card__title">{title}</span>
                {meta ? <span className="gesint-selectable-card__meta">{meta}</span> : null}
            </span>
            {trailing}
        </button>
    );
}

/** Indicador à direita do card: contador quando há itens, ponto quando não há. */
export function SelectableCardCount({ count, active = false }: { count: number; active?: boolean }) {
    if (count > 0) {
        return (
            <span className={clsx("gesint-selectable-card__count", active && "gesint-selectable-card__count--active")}>
                {count}
            </span>
        );
    }
    return <span className={clsx("gesint-selectable-card__dot", active && "gesint-selectable-card__dot--active")} />;
}
