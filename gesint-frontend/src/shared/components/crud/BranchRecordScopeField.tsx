"use client";

import {useMemo} from "react";

import {useActiveBranch} from "@/shared/context/ActiveBranchContext";
import {InputSelect} from "@/shared/components/ui/input/index";

/** Valor sentinela do select para cadastro disponível em todas as filiais ({@code company_id} nulo). */
export const BRANCH_CATALOG_TOTAL_VALUE = "__TOTAL__";

type BranchRecordScopeFieldProps = {
    companyId?: string | null;
    onChange: (companyId: string | null) => void;
    wrapperClassName?: string;
};

/**
 * Onde o cadastro vale: uma filial ou todas. Sem filial cadastrada, fica visível e desativado.
 */
export function BranchRecordScopeField({
    companyId,
    onChange,
    wrapperClassName = "sm:col-span-12",
}: BranchRecordScopeFieldProps) {
    const {branches} = useActiveBranch();
    const hasBranches = branches.length > 0;

    const items = useMemo(
        () => [
            {value: BRANCH_CATALOG_TOTAL_VALUE, label: "Todas as filiais"},
            ...branches.map((branch) => ({value: branch.id, label: branch.name})),
        ],
        [branches],
    );

    const value = !hasBranches || companyId == null ? BRANCH_CATALOG_TOTAL_VALUE : companyId;
    const hint = hasBranches
        ? "Escolha uma filial ou deixe valendo em todas."
        : "Nenhuma filial cadastrada. O cadastro vale para a empresa toda.";

    return (
        <div className={wrapperClassName}>
            <InputSelect
                label="Válido para"
                items={items}
                value={value}
                disabled={!hasBranches}
                onValueChange={(next) => onChange(next === BRANCH_CATALOG_TOTAL_VALUE ? null : next)}
            />
            <p className="gesint-hint">{hint}</p>
        </div>
    );
}
