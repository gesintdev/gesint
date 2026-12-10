"use client";

import {useMemo} from "react";

import {InputSelect} from "@/shared/components/ui/input/index";
import {useActiveBranch} from "@/shared/context/ActiveBranchContext";

/** Valor sentinela do select para cadastro disponível em todas as filiais ({@code company_id} nulo). */
export const BRANCH_CATALOG_TOTAL_VALUE = "__TOTAL__";

type BranchRecordScopeFieldProps = {
    companyId?: string | null;
    onChange: (companyId: string | null) => void;
    wrapperClassName?: string;
};

/**
 * Onde o cadastro vale: uma filial ou todas.
 *
 * Cliente sem filial fica só com a matriz (uma company). Nesse caso não há escolha, o campo
 * continua visível e desativado, e o cadastro vale para a empresa toda. O seletor do header
 * usa o mesmo critério: some quando há no máximo um estabelecimento.
 */
export function BranchRecordScopeField({
    companyId,
    onChange,
    wrapperClassName = "sm:col-span-12",
}: BranchRecordScopeFieldProps) {
    const {branches} = useActiveBranch();
    const canChooseBranch = branches.length > 1;

    const items = useMemo(
        () => [
            {value: BRANCH_CATALOG_TOTAL_VALUE, label: "Todas as filiais"},
            ...branches.map((branch) => ({value: branch.id, label: branch.name})),
        ],
        [branches],
    );

    const value = companyId == null ? BRANCH_CATALOG_TOTAL_VALUE : companyId;
    const hint = canChooseBranch
        ? "Escolha uma filial ou deixe valendo em todas."
        : "Nenhuma filial cadastrada. O cadastro vale para a empresa toda.";

    return (
        <div className={wrapperClassName}>
            <InputSelect
                label="Válido para"
                items={items}
                value={value}
                disabled={!canChooseBranch}
                onValueChange={(next) => onChange(next === BRANCH_CATALOG_TOTAL_VALUE ? null : next)}
            />
            <p className="gesint-hint">{hint}</p>
        </div>
    );
}
