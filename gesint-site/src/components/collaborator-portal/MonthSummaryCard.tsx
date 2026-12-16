import Link from "next/link";

import {Balance} from "@/components/collaborator-portal/Balance";
import {ChartIcon, ChevronRightIcon, ClockIcon, SunIcon, WalletIcon} from "@/components/collaborator-portal/icons";
import {PortalCard} from "@/components/collaborator-portal/PortalCard";
import {formatDate, formatHours} from "@/collaborator-portal/format";
import type {MonthSummary} from "@/collaborator-portal/types";

/** Resumo do mês: horas trabalhadas, banco de horas e férias. */
export function MonthSummaryCard({summary, journeyHref}: {summary: MonthSummary; journeyHref: string}) {
    return (
        <PortalCard
            title="Resumo do mês"
            icon={<ChartIcon/>}
            className="h-full"
            action={
                <Link href={journeyHref} className="cp-link">
                    Detalhes
                    <ChevronRightIcon className="size-4"/>
                </Link>
            }
        >
            <p className="cp-muted">{summary.monthLabel}</p>
            <ul className="mt-2">
                <li className="cp-row">
                    <ClockIcon className="text-muted"/>
                    <span className="min-w-0 flex-1">
                        <span className="block text-ui text-ink">Horas trabalhadas</span>
                        <span className="block text-label text-muted">de {formatHours(summary.expectedMinutes)} previstas</span>
                    </span>
                    <span className="cp-value">{formatHours(summary.workedMinutes)}</span>
                </li>
                {summary.hourBankEnabled ? (
                    <li className="cp-row">
                        <WalletIcon className="text-muted"/>
                        <span className="min-w-0 flex-1 text-ui text-ink">Banco de horas</span>
                        <Balance minutes={summary.hourBankMinutes} className="cp-value"/>
                    </li>
                ) : null}
                {summary.vacation ? (
                    <li className="cp-row">
                        <SunIcon className="text-muted"/>
                        <span className="min-w-0 flex-1">
                            <span className="block text-ui text-ink">Saldo de férias</span>
                            <span className="block text-label text-muted">
                                {summary.vacation.expired ? "prazo vencido em" : "tirar até"} {formatDate(summary.vacation.deadline)}
                            </span>
                        </span>
                        <span className="cp-value">{summary.vacation.days} dias</span>
                    </li>
                ) : null}
            </ul>
        </PortalCard>
    );
}
