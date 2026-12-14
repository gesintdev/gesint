"use client";

import {useState, type FormEvent} from "react";

import {FormNotice, TextField} from "@/components/forms";
import {Button} from "@/components/ui";
import {portalAction} from "@/collaborator-portal/api";
import {onlyDigits} from "@/lib/digits";

export type FoundCompany = {code: string; name: string};

/** Nome da empresa pelo código de 9 dígitos; `null` com a mensagem quando não achar. */
export async function findCompany(code: string): Promise<{company: FoundCompany | null; message?: string}> {
    const result = await portalAction<{name: string}>(`/empresa?codigo=${code}`, {method: "GET"}, false);
    if (result.ok) return {company: {code, name: result.data.name}};
    if (result.status === 404) return {company: null, message: "Não encontramos uma empresa com esse código. Confira com o RH."};
    return {company: null, message: result.message};
}

/** Primeiro passo das entradas do portal: o código de 9 dígitos que identifica a empresa. */
export function CompanyCodeStep({initialCode = "", onFound}: {initialCode?: string; onFound: (company: FoundCompany) => void}) {
    const [code, setCode] = useState(initialCode);
    const [error, setError] = useState<string | null>(null);
    const [searching, setSearching] = useState(false);

    async function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (code.length !== 9) {
            setError("O código da empresa tem 9 números.");
            return;
        }
        setSearching(true);
        const {company, message} = await findCompany(code);
        setSearching(false);
        if (!company) {
            setError(message ?? null);
            return;
        }
        setError(null);
        onFound(company);
    }

    return (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
            <TextField
                label="Código da empresa"
                name="codigo-empresa"
                inputMode="numeric"
                autoComplete="off"
                placeholder="9 números"
                value={code}
                onChange={(event) => setCode(onlyDigits(event.target.value, 9))}
                required
            />
            <p className="-mt-2 text-small text-muted">Está no seu crachá ou no comunicado do RH.</p>
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            <Button type="submit" className="w-full" disabled={searching}>
                {searching ? "Procurando…" : "Continuar"}
            </Button>
        </form>
    );
}

/** A empresa escolhida, com a opção de trocar. */
export function CompanyChip({company, onChange}: {company: FoundCompany; onChange: () => void}) {
    return (
        <div className="flex items-center justify-between gap-4 rounded-control border border-line bg-white px-4 py-3">
            <div className="min-w-0">
                <p className="truncate text-body font-medium text-ink">{company.name}</p>
                <p className="text-small text-muted tabular-nums">Código {company.code}</p>
            </div>
            <button type="button" onClick={onChange} className="shrink-0 cursor-pointer text-small font-medium text-brand hover:text-brand-hover">
                Trocar
            </button>
        </div>
    );
}
