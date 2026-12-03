import {Enter} from "@/components/motion";
import {Divider, StatusBadge} from "@/components/ui";
import type {HubContract, HubContractGroup} from "@/server/contracts";

function ContractDetails({contract}: {contract: HubContract}) {
    const details = [contract.typeLabel, contract.period, contract.dueDay ? `Vencimento ${contract.dueDay.toLowerCase()}` : null, contract.withAi ? "Com I.A." : null].filter(
        (item): item is string => Boolean(item),
    );
    if (details.length === 0) return null;
    return <p className="mt-1 text-[13px] text-muted">{details.join(" · ")}</p>;
}

/** Contratos do comprador, agrupados pela empresa do Admin. */
export function ContractsView({groups, unavailable}: {groups: HubContractGroup[]; unavailable: boolean}) {
    if (unavailable) {
        return (
            <p className="mt-8 rounded-[5px] bg-warning-bg px-4 py-3 text-[13px] text-warning-fg">
                Não foi possível carregar os contratos agora. Tente de novo em instantes.
            </p>
        );
    }

    if (groups.length === 0) {
        return (
            <p className="mt-8 rounded-[5px] border border-line bg-white px-4 py-4 text-[14px] leading-relaxed text-muted">
                Nenhum contrato encontrado para este e-mail. Eles aparecem quando este e-mail é contato ou usuário de um cliente com plano no Admin.
            </p>
        );
    }

    return (
        <div className="mt-8 flex flex-col gap-4 md:mt-10">
            {groups.map((group, index) => (
                <Enter key={group.clientId} delay={0.08 * index}>
                    <article className="rounded-md bg-white px-5 py-6 md:px-8 md:py-7">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h2 className="text-[22px] font-light leading-tight text-ink md:text-[24px]">{group.clientName}</h2>
                                {group.legalName ? <p className="mt-1 text-[13px] text-muted">{group.legalName}</p> : null}
                            </div>
                            {group.plan ? (
                                <StatusBadge tone={group.plan.billingTone} className="h-7 px-2.5 text-[11px]">
                                    {group.plan.billingLabel}
                                </StatusBadge>
                            ) : null}
                        </div>

                        {group.plan ? (
                            <p className="mt-4 text-[14px] text-ink">
                                Plano {group.plan.code}
                                {group.plan.monthlyAmount ? <span className="text-muted"> · {group.plan.monthlyAmount} por mês</span> : null}
                                {group.plan.period ? <span className="text-muted"> · {group.plan.period}</span> : null}
                            </p>
                        ) : null}

                        {group.contracts.length > 0 ? (
                            <ul className="mt-5 flex flex-col">
                                {group.contracts.map((contract, contractIndex) => (
                                    <li key={contract.id} className={contractIndex > 0 ? "border-t border-line" : ""}>
                                        <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                                            <div className="min-w-0">
                                                <p className="text-[16px] text-ink">{contract.systemName}</p>
                                                {contract.moduleName ? <p className="mt-0.5 text-[13px] text-muted">{contract.moduleName}</p> : null}
                                                <ContractDetails contract={contract}/>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
                                                <StatusBadge tone={contract.statusTone} className="h-7 px-2.5 text-[11px]">
                                                    {contract.statusLabel}
                                                </StatusBadge>
                                                {contract.agreedAmount ? <p className="text-[14px] text-ink">{contract.agreedAmount}</p> : null}
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <>
                                <Divider className="mt-5"/>
                                <p className="mt-4 text-[14px] text-muted">Plano registrado, sem sistema contratado ainda.</p>
                            </>
                        )}
                    </article>
                </Enter>
            ))}
        </div>
    );
}
