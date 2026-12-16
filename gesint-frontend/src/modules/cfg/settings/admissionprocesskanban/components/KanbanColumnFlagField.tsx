"use client";

import clsx from "clsx";
import { useId } from "react";

import { InputCheckbox } from "@/shared/components/ui/input/index";
import { InputFieldChrome } from "@/shared/components/ui/input/InputFieldChrome";

/** Opção liga/desliga da coluna do Kanban (prazo, scorecard, aviso ao candidato), no visual de escolha marcada. */
export function KanbanColumnFlagField({
    label,
    optionLabel,
    hint,
    checked,
    onCheckedChange,
}: {
    label: string;
    optionLabel: string;
    hint?: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
}) {
    const id = useId();
    return (
        <InputFieldChrome
            label={label}
            id={id}
            labelFor={false}
            wrapperClassName="min-w-0 sm:col-span-6 lg:col-span-4"
            hint={hint}
        >
            <InputCheckbox
                size="xs"
                checked={checked}
                onCheckedChange={onCheckedChange}
                label={optionLabel}
                className={clsx(
                    "gesint-choice-option gesint-choice-option--outlined w-full",
                    checked ? "gesint-choice-option--active text-primary" : "text-base-content/85",
                )}
                labelClassName={clsx(
                    "gesint-choice-option__label whitespace-nowrap",
                    checked ? "text-primary" : "text-base-content/75",
                )}
            />
        </InputFieldChrome>
    );
}
