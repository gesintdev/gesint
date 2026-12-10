"use client";

import clsx from "clsx";

import type { AppIcon } from "@/shared/components/icons";

export type ChoiceCardOption<T extends string> = {
    value: T;
    label: string;
    /** Uma frase com o efeito da escolha. */
    description: string;
    icon: AppIcon;
};

type ChoiceCardGroupProps<T extends string> = {
    /** Nome acessível do grupo (ex.: "Tema"). */
    label: string;
    options: ReadonlyArray<ChoiceCardOption<T>>;
    /** Opção marcada; `null` enquanto o valor ainda não é conhecido (nenhuma fica marcada). */
    value: T | null;
    onChange: (_value: T) => void;
    disabled?: boolean;
    className?: string;
};

/**
 * Escolha única entre poucas opções, em cartões com ícone, nome e efeito. Colunas por largura do
 * contêiner (não da janela): 1 coluna no estreito, até 3 lado a lado.
 */
export function ChoiceCardGroup<T extends string>({
    label,
    options,
    value,
    onChange,
    disabled = false,
    className,
}: ChoiceCardGroupProps<T>) {
    return (
        <div className={clsx("gesint-choice-cards", className)} data-count={Math.min(options.length, 3)}>
            <div role="radiogroup" aria-label={label} className="gesint-choice-cards__grid">
                {options.map((option) => {
                    const Icon = option.icon;
                    const active = value === option.value;
                    return (
                        <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={disabled}
                            onClick={() => onChange(option.value)}
                            className={clsx("gesint-choice-card", active && "gesint-choice-card--active")}
                        >
                            <span className="gesint-choice-card__icon">
                                <Icon className="size-4" strokeWidth={2} />
                            </span>
                            <span className="min-w-0">
                                <span className="gesint-choice-card__label">{option.label}</span>
                                <span className="gesint-choice-card__description">{option.description}</span>
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
