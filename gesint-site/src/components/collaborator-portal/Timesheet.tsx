"use client";

import Link from "next/link";
import {Fragment, useState} from "react";

import {Balance} from "@/components/collaborator-portal/Balance";
import {FilterChips} from "@/components/collaborator-portal/FilterChips";
import {timesheetStatus} from "@/components/collaborator-portal/statuses";
import {StatusBadge} from "@/components/ui";
import {formatDayMonth, formatHours, formatWeekdayShort, timeToMinutes} from "@/collaborator-portal/format";
import {portalNewRequestHref} from "@/collaborator-portal/routes";
import type {TimesheetDay} from "@/collaborator-portal/types";

type Filter = "all" | "attention";

/** Rótulos das quatro marcações do dia, na ordem. */
const punchLabels = ["Entrada", "Intervalo", "Retorno", "Saída"] as const;

/** Diferença tolerada por marcação antes de destacar (minutos). */
const TOLERANCE = 5;

const needsAttention = (day: TimesheetDay) => day.status === "MISSING_PUNCH" || day.status === "ADJUSTMENT_PENDING" || day.status === "ABSENCE";

type PunchView = {time?: string; tone: "" | "late" | "extra" | "missing" | "none"; title?: string};

/**
 * Lê cada marcação contra a prevista: chegar depois (entrada, retorno) ou sair antes conta contra;
 * chegar antes da entrada ou sair depois conta a favor. Dentro da tolerância, nada é destacado.
 */
function readPunches(day: TimesheetDay): PunchView[] {
    return day.expected.map((expected, index) => {
        const time = day.punches[index] ?? undefined;
        // Escala sem intervalo: as colunas do meio só mostram o que foi marcado.
        if (!expected) return time ? {time, tone: ""} : {tone: "none"};
        // Hoje: marcação ainda por fazer não é falta.
        if (!time) return day.status === "TODAY" ? {tone: "none", title: `Prevista ${expected}`} : {tone: "missing", title: `Marcação não registrada (prevista ${expected})`};
        const diff = timeToMinutes(time) - timeToMinutes(expected);
        if (Math.abs(diff) <= TOLERANCE) return {time, tone: ""};
        const leavingEarly = index === 1 || index === 3;
        const against = leavingEarly ? diff < 0 : diff > 0;
        const direction = diff > 0 ? "depois" : "antes";
        return {time, tone: against ? "late" : "extra", title: `${Math.abs(diff)} min ${direction} do previsto (${expected})`};
    });
}

function Punch({punch}: {punch: PunchView}) {
    if (punch.tone === "none") {
        return (
            <span className="text-muted" title={punch.title}>
                —
            </span>
        );
    }
    if (punch.tone === "missing") {
        return (
            <span className="cp-punch--missing" title={punch.title}>
                Faltou
            </span>
        );
    }
    return (
        <span className={`cp-punch ${punch.tone ? `cp-punch--${punch.tone}` : ""}`} title={punch.title}>
            {punch.time}
        </span>
    );
}

function DayLabel({date}: {date: string}) {
    return (
        <>
            <span className="font-medium tabular-nums">{formatDayMonth(date)}</span>
            <span className="ml-2 text-muted">{formatWeekdayShort(date)}</span>
        </>
    );
}

function AdjustLink({day}: {day: TimesheetDay}) {
    if (day.status !== "MISSING_PUNCH") return null;
    return (
        <Link href={`${portalNewRequestHref}?tipo=ajuste&dia=${day.date}`} className="cp-link">
            Pedir ajuste
        </Link>
    );
}

/** Espelho de ponto: as quatro marcações de cada dia contra o previsto, o saldo do dia e o total do período. */
export function Timesheet({days}: {days: TimesheetDay[]}) {
    const [filter, setFilter] = useState<Filter>("all");
    const attention = days.filter(needsAttention);
    const visible = filter === "all" ? days : attention;
    const totalWorked = days.reduce((sum, day) => sum + day.workedMinutes, 0);
    const totalBalance = days.reduce((sum, day) => sum + day.balanceMinutes, 0);

    return (
        <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <FilterChips
                    label="Filtrar dias"
                    value={filter}
                    onChange={setFilter}
                    options={[
                        {value: "all", label: "Todos os dias", count: days.length},
                        {value: "attention", label: "Pendências", count: attention.length},
                    ]}
                />
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-muted">
                    <span className="cp-punch--late">Atraso ou saída antes</span>
                    <span className="cp-punch--extra">Tempo a mais</span>
                    <span className="max-lg:hidden">Passe o mouse no horário para ver a diferença.</span>
                </p>
            </div>

            {visible.length === 0 ? <p className="cp-muted mt-6">Nenhuma pendência no período. Tudo certo!</p> : null}

            {/* Desktop: tabela com uma coluna por marcação */}
            {visible.length > 0 ? (
                <div className="cp-card mt-5 overflow-hidden max-lg:hidden">
                    <table className="cp-table">
                        <thead>
                            <tr>
                                <th className="w-32">Dia</th>
                                {punchLabels.map((label) => (
                                    <th key={label} className="w-24">
                                        {label}
                                    </th>
                                ))}
                                <th className="w-28 text-right!">Trabalhado</th>
                                <th className="w-28 text-right!">Saldo</th>
                                <th className="pl-8!">Situação</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visible.map((day) => {
                                const status = timesheetStatus[day.status];
                                const off = day.expected.length === 0;
                                const note = day.note || day.status === "MISSING_PUNCH";
                                return (
                                    <Fragment key={day.date}>
                                        <tr className={off ? "cp-table__row--off" : ""}>
                                            <td className="whitespace-nowrap">
                                                <DayLabel date={day.date}/>
                                            </td>
                                            {off ? (
                                                <td colSpan={4}>Sem jornada prevista</td>
                                            ) : (
                                                readPunches(day).map((punch, index) => (
                                                    <td key={punchLabels[index]}>
                                                        <Punch punch={punch}/>
                                                    </td>
                                                ))
                                            )}
                                            <td className="text-right tabular-nums">{day.workedMinutes ? formatHours(day.workedMinutes) : "—"}</td>
                                            <td className="text-right">{off ? "—" : <Balance minutes={day.balanceMinutes}/>}</td>
                                            <td className="pl-8!">
                                                <StatusBadge tone={status.tone} className="cp-badge">
                                                    {status.label}
                                                </StatusBadge>
                                            </td>
                                        </tr>
                                        {note ? (
                                            <tr className="cp-table__note">
                                                <td/>
                                                <td colSpan={7}>
                                                    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                                        {day.note}
                                                        <AdjustLink day={day}/>
                                                    </span>
                                                </td>
                                            </tr>
                                        ) : null}
                                    </Fragment>
                                );
                            })}
                        </tbody>
                        {filter === "all" ? (
                            <tfoot>
                                <tr>
                                    <td colSpan={5}>Total do período</td>
                                    <td className="text-right tabular-nums">{formatHours(totalWorked)}</td>
                                    <td className="text-right">
                                        <Balance minutes={totalBalance}/>
                                    </td>
                                    <td/>
                                </tr>
                            </tfoot>
                        ) : null}
                    </table>
                </div>
            ) : null}

            {/* Celular: um cartão por dia, com as quatro marcações em grade */}
            <ul className="mt-5 flex flex-col gap-3 lg:hidden">
                {visible.map((day) => {
                    const status = timesheetStatus[day.status];
                    const off = day.expected.length === 0;
                    return (
                        <li key={day.date} className={`cp-card px-4 py-3.5 ${off ? "bg-surface/50" : ""}`}>
                            <div className="flex items-center justify-between gap-3">
                                <p className="text-body text-ink">
                                    <DayLabel date={day.date}/>
                                </p>
                                <StatusBadge tone={status.tone} className="cp-badge">
                                    {status.label}
                                </StatusBadge>
                            </div>
                            {off ? null : (
                                <>
                                    <dl className="mt-3 grid grid-cols-4 gap-2 border-y border-line py-2.5">
                                        {readPunches(day).map((punch, index) => (
                                            <div key={punchLabels[index]}>
                                                <dt className="text-caption text-muted">{punchLabels[index]}</dt>
                                                <dd className="mt-0.5 text-ui text-ink">
                                                    <Punch punch={punch}/>
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                    <p className="mt-2.5 flex items-center justify-between text-small text-muted">
                                        <span>{formatHours(day.workedMinutes)} trabalhadas</span>
                                        <span>
                                            saldo <Balance minutes={day.balanceMinutes} className="font-medium"/>
                                        </span>
                                    </p>
                                </>
                            )}
                            {day.note ? <p className="mt-2 text-small text-muted">{day.note}</p> : null}
                            {day.status === "MISSING_PUNCH" ? (
                                <div className="mt-2">
                                    <AdjustLink day={day}/>
                                </div>
                            ) : null}
                        </li>
                    );
                })}
                {filter === "all" && visible.length > 0 ? (
                    <li className="flex items-center justify-between rounded-lg bg-surface px-4 py-3 text-small text-ink">
                        <span className="font-medium">Total do período</span>
                        <span className="tabular-nums">
                            {formatHours(totalWorked)} · <Balance minutes={totalBalance} className="font-medium"/>
                        </span>
                    </li>
                ) : null}
            </ul>
        </>
    );
}
