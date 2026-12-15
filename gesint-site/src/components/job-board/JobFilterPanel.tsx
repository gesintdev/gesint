"use client";

import {useEffect, useRef} from "react";

import {HiddenFilters} from "@/components/job-board/JobSearchForm";
import {type JobFilters, JOBS_PATH} from "@/job-board/filters";
import {CONTRACT_LABELS, MODALITY_LABELS, POSTED_WITHIN_LABELS, SENIORITY_LABELS} from "@/job-board/format";
import type {JobFacets} from "@/job-board/types";

/**
 * Filtros laterais. Formulário `GET`: cada mudança envia na hora (com JavaScript); sem JavaScript, o botão
 * Aplicar. No celular fica recolhido em "Filtros". Ao lado de cada opção, quantas vagas ela traz.
 */
export function JobFilterPanel({
    filters,
    facets,
    action = JOBS_PATH,
}: {
    filters: JobFilters;
    facets: JobFacets;
    action?: string;
}) {
    const formRef = useRef<HTMLFormElement>(null);
    const detailsRef = useRef<HTMLDetailsElement>(null);
    // No desktop os filtros ficam sempre abertos (o "Filtros" some); no celular começam recolhidos.
    useEffect(() => {
        if (detailsRef.current && window.matchMedia("(min-width: 1024px)").matches) detailsRef.current.open = true;
    }, []);
    // Campos vazios ficam fora da URL (`?modelo=REMOTO`, não `?modelo=REMOTO&salario=&publicada=`).
    const submit = () => {
        const form = formRef.current;
        if (!form) return;
        const empty = Array.from(form.elements).filter(
            (field): field is HTMLInputElement | HTMLSelectElement =>
                (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) && field.name !== "" && field.value === "",
        );
        empty.forEach((field) => (field.disabled = true));
        form.requestSubmit();
        empty.forEach((field) => (field.disabled = false));
    };
    const activeCount =
        filters.modalities.length +
        filters.contracts.length +
        filters.seniorities.length +
        (filters.salaryMin ? 1 : 0) +
        (filters.withSalary ? 1 : 0) +
        (filters.postedWithin ? 1 : 0) +
        (filters.pcd ? 1 : 0);

    return (
        <details ref={detailsRef} className="jb-filters group">
            <summary className="jb-filters__summary">
                <span>Filtros{activeCount ? ` (${activeCount})` : ""}</span>
                <span aria-hidden className="text-muted transition-transform group-open:rotate-180">
                    ▾
                </span>
            </summary>
            <form ref={formRef} action={action} method="get" className="jb-filters__body" onChange={submit}>
                <HiddenFilters
                    filters={filters}
                    skip={["modelo", "contrato", "nivel", "salario", "com_salario", "publicada", "pcd"]}
                />
                <OptionGroup
                    title="Modelo de trabalho"
                    name="modelo"
                    labels={MODALITY_LABELS}
                    selected={filters.modalities}
                    counts={facets.workModality}
                />
                <OptionGroup
                    title="Tipo de contrato"
                    name="contrato"
                    labels={CONTRACT_LABELS}
                    selected={filters.contracts}
                    counts={facets.contractType}
                />
                <OptionGroup
                    title="Nível"
                    name="nivel"
                    labels={SENIORITY_LABELS}
                    selected={filters.seniorities}
                    counts={facets.seniorityLevel}
                />
                <fieldset className="jb-filter-group">
                    <legend className="jb-filter-group__title">Salário a partir de</legend>
                    <select name="salario" defaultValue={filters.salaryMin ?? ""} className="jb-input mt-2.5">
                        <option value="">Qualquer valor</option>
                        {[1500, 2500, 4000, 6000, 8000, 12000, 16000].map((value) => (
                            <option key={value} value={value}>
                                {`R$ ${value.toLocaleString("pt-BR")}`}
                            </option>
                        ))}
                    </select>
                    <label className="jb-option">
                        <input type="checkbox" name="com_salario" value="1" defaultChecked={filters.withSalary}/>
                        Só com salário informado
                    </label>
                </fieldset>
                <fieldset className="jb-filter-group">
                    <legend className="jb-filter-group__title">Data de publicação</legend>
                    <label className="jb-option mt-2.5">
                        <input type="radio" name="publicada" value="" defaultChecked={!filters.postedWithin}/>
                        Qualquer data
                    </label>
                    {Object.entries(POSTED_WITHIN_LABELS).map(([value, label]) => (
                        <label key={value} className="jb-option">
                            <input type="radio" name="publicada" value={value} defaultChecked={filters.postedWithin === value}/>
                            {label}
                        </label>
                    ))}
                </fieldset>
                <fieldset className="jb-filter-group">
                    <legend className="jb-filter-group__title">Inclusão</legend>
                    <label className="jb-option mt-2.5">
                        <input type="checkbox" name="pcd" value="1" defaultChecked={filters.pcd}/>
                        Vagas afirmativas PcD
                    </label>
                </fieldset>
                <noscript>
                    <button type="submit" className="site-btn site-btn--outline w-full justify-center">
                        Aplicar filtros
                    </button>
                </noscript>
            </form>
        </details>
    );
}

function OptionGroup<T extends string>({
    title,
    name,
    labels,
    selected,
    counts,
}: {
    title: string;
    name: string;
    labels: Record<T, string>;
    selected: T[];
    counts: Record<string, number>;
}) {
    return (
        <fieldset className="jb-filter-group">
            <legend className="jb-filter-group__title">{title}</legend>
            {(Object.keys(labels) as T[]).map((value, index) => (
                <label key={value} className={`jb-option ${index === 0 ? "mt-2.5" : ""}`}>
                    <input type="checkbox" name={name} value={value} defaultChecked={selected.includes(value)}/>
                    {labels[value]}
                    <span className="jb-option__count">{counts[value] ?? 0}</span>
                </label>
            ))}
        </fieldset>
    );
}
