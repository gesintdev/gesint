"use client";

/** Filtro em pílulas (uma opção ativa). */
export function FilterChips<T extends string>({
    options,
    value,
    onChange,
    label,
}: {
    options: {value: T; label: string; count?: number}[];
    value: T;
    onChange: (value: T) => void;
    label: string;
}) {
    return (
        <div role="group" aria-label={label} className="flex flex-wrap gap-2">
            {options.map((option) => (
                <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)} className="cp-chip">
                    {option.label}
                    {option.count !== undefined ? <span className="ml-1.5 tabular-nums opacity-70">{option.count}</span> : null}
                </button>
            ))}
        </div>
    );
}
