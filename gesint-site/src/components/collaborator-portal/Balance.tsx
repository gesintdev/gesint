import {balanceTone, formatBalance} from "@/collaborator-portal/format";

const toneClass = {positive: "cp-positive", negative: "cp-negative", zero: ""} as const;

/** Saldo de horas com sinal e cor (verde positivo, vermelho negativo). */
export function Balance({minutes, className = ""}: {minutes: number; className?: string}) {
    return <span className={`tabular-nums ${toneClass[balanceTone(minutes)]} ${className}`}>{formatBalance(minutes)}</span>;
}
