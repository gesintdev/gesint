"use client";

import clsx from "clsx";

import type { AppIcon } from "@/shared/components/icons";

export type SegmentedControlOption<T extends string> = {
    value: T;
    label: string;
    icon?: AppIcon;
};

type SegmentedControlProps<T extends string> = {
    /** Nome acessível do grupo (ex.: "Filtrar admissões"). */
    label: string;
    options: ReadonlyArray<SegmentedControlOption<T>>;
    value: T;
    onChange: (value: T) => void;
    className?: string;
};

/**
 * Escolha única em faixa: grupo com borda, itens (ícone + texto) separados por divisória fina
 * e o item ativo preenchido. Use para filtros rápidos de listagem.
 */
export function SegmentedControl<T extends string>({
    label,
    options,
    value,
    onChange,
    className,
}: SegmentedControlProps<T>) {
    return (
        <div role="radiogroup" aria-label={label} className={clsx("gesint-segmented", className)}>
            {options.map((option) => {
                const selected = option.value === value;
                const Icon = option.icon;
                return (
                    <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onChange(option.value)}
                        className={clsx("gesint-segmented__item", selected && "gesint-segmented__item--active")}
                    >
                        {Icon ? <Icon className="size-3 shrink-0" strokeWidth={2} aria-hidden /> : null}
                        <span>{option.label}</span>
                    </button>
                );
            })}
        </div>
    );
}
