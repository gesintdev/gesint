"use client";

import clsx from "clsx";

import { InputCheckbox } from "@/shared/components/ui/input/index";

type JobVacancyPublicationOptionProps = {
    title: string;
    description: string;
    checked: boolean;
    disabled?: boolean;
    onCheckedChange: (checked: boolean) => void;
};

/** Opção marcável da seção Publicação da vaga (página pública, Google for Jobs, Portal de Vagas...). */
export function JobVacancyPublicationOption({
    title,
    description,
    checked,
    disabled = false,
    onCheckedChange,
}: JobVacancyPublicationOptionProps) {
    return (
        <label
            className={clsx(
                "flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition-colors",
                disabled && "opacity-60",
                !disabled && checked
                    ? "border-primary/40 bg-primary/5"
                    : "border-base-300 bg-base-100 hover:border-base-content/20",
            )}
        >
            <InputCheckbox
                size="sm"
                checked={checked}
                disabled={disabled}
                onCheckedChange={onCheckedChange}
                className="mt-0.5"
                aria-label={title}
            />
            <span className="min-w-0">
                <span className="block text-sm font-semibold text-base-content">{title}</span>
                <span className="mt-0.5 block text-xs text-base-content/55">{description}</span>
            </span>
        </label>
    );
}
