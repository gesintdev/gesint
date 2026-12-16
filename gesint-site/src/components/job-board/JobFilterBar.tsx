"use client";

import {type ReactNode, useEffect, useRef} from "react";

import {HiddenFilters} from "@/components/job-board/JobSearchForm";
import {type JobFilters, JOBS_PATH} from "@/job-board/filters";
import {CONTRACT_LABELS, MODALITY_LABELS, POSTED_WITHIN_LABELS, SENIORITY_LABELS} from "@/job-board/format";
import type {JobFacets} from "@/job-board/types";

const SALARIES = [1500, 2500, 4000, 6000, 8000, 12000, 16000];

/**
 * Filtros numa linha só: cada grupo abre uma lista pequena (um aberto por vez) e cada mudança busca na hora.
 * Formulário `GET` comum: sem JavaScript, o botão Aplicar. Ao lado de cada opção, quantas vagas ela traz.
 */
export function JobFilterBar({
    filters,
    facets,
    action = JOBS_PATH,
    trailing,
}: {
    filters: JobFilters;
    facets: JobFacets;
    action?: string;
    /** À direita da linha (a ordenação). */
    trailing?: ReactNode;
}) {
    const formRef = useRef<HTMLFormElement>(null);

    // Clique fora ou Esc fecha a lista aberta.
    useEffect(() => {
        const closeAll = () => formRef.current?.querySelectorAll("details[open]").forEach((item) => item.removeAttribute("open"));
        const onPointer = (event: PointerEvent) => {
            if (!formRef.current?.contains(event.target as Node)) closeAll();
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") closeAll();
        };
        document.addEventListener("pointerdown", onPointer);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("pointerdown", onPointer);
            document.removeEventListener("keydown", onKey);
        };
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

    return (
        <div className="jb-filterbar">
            <form ref={formRef} action={action} method="get" className="jb-filterbar__pills" onChange={submit}>
                <HiddenFilters
                    filters={filters}
                    skip={["modelo", "contrato", "nivel", "salario", "com_salario", "publicada", "pcd"]}
                />
                <OptionPill
                    title="Modelo"
                    name="modelo"
                    labels={MODALITY_LABELS}
                    selected={filters.modalities}
                    counts={facets.workModality}
                />
                <OptionPill
                    title="Contrato"
                    name="contrato"
                    labels={CONTRACT_LABELS}
                    selected={filters.contracts}
                    counts={facets.contractType}
                />
                <OptionPill
                    title="Nível"
                    name="nivel"
                    labels={SENIORITY_LABELS}
                    selected={filters.seniorities}
                    counts={facets.seniorityLevel}
                />
                <Pill title="Salário" active={(filters.salaryMin ? 1 : 0) + (filters.withSalary ? 1 : 0)}>
                    <label className="jb-option">
                        <input type="radio" name="salario" value="" defaultChecked={!filters.salaryMin}/>
                        Qualquer valor
                    </label>
                    {SALARIES.map((value) => (
                        <label key={value} className="jb-option">
                            <input type="radio" name="salario" value={value} defaultChecked={filters.salaryMin === value}/>
                            {`A partir de R$ ${value.toLocaleString("pt-BR")}`}
                        </label>
                    ))}
                    <span aria-hidden className="my-1 h-px bg-line"/>
                    <label className="jb-option">
                        <input type="checkbox" name="com_salario" value="1" defaultChecked={filters.withSalary}/>
                        Só com salário informado
                    </label>
                </Pill>
                <Pill title="Publicação" active={filters.postedWithin ? 1 : 0}>
                    <label className="jb-option">
                        <input type="radio" name="publicada" value="" defaultChecked={!filters.postedWithin}/>
                        Qualquer data
                    </label>
                    {Object.entries(POSTED_WITHIN_LABELS).map(([value, label]) => (
                        <label key={value} className="jb-option">
                            <input type="radio" name="publicada" value={value} defaultChecked={filters.postedWithin === value}/>
                            {label}
                        </label>
                    ))}
                </Pill>
                <label className={`jb-pill jb-pill--toggle ${filters.pcd ? "jb-pill--active" : ""}`}>
                    <input type="checkbox" name="pcd" value="1" defaultChecked={filters.pcd} className="sr-only"/>
                    Vagas PcD
                </label>
                <noscript>
                    <button type="submit" className="jb-pill">
                        Aplicar
                    </button>
                </noscript>
            </form>
            {trailing}
        </div>
    );
}

function Pill({title, active, children}: {title: string; active: number; children: ReactNode}) {
    return (
        <details name="jb-filter" className="jb-pill-menu">
            <summary className={`jb-pill ${active ? "jb-pill--active" : ""}`}>
                {title}
                {active ? <span className="jb-pill__count">{active}</span> : null}
                <svg aria-hidden viewBox="0 0 20 20" className="jb-pill__chevron" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="m6 8 4 4 4-4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
            </summary>
            <fieldset className="jb-pill-menu__panel">
                <legend className="sr-only">{title}</legend>
                {children}
            </fieldset>
        </details>
    );
}

function OptionPill<T extends string>({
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
        <Pill title={title} active={selected.length}>
            {(Object.keys(labels) as T[]).map((value) => (
                <label key={value} className="jb-option">
                    <input type="checkbox" name={name} value={value} defaultChecked={selected.includes(value)}/>
                    {labels[value]}
                    <span className="jb-option__count">{counts[value] ?? 0}</span>
                </label>
            ))}
        </Pill>
    );
}
