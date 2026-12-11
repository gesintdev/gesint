"use client";

import Link from "next/link";
import {useState} from "react";

import {Balance} from "@/components/collaborator-portal/Balance";
import {FilterChips} from "@/components/collaborator-portal/FilterChips";
import {timesheetStatus} from "@/components/collaborator-portal/statuses";
import {StatusBadge} from "@/components/ui";
import {formatDayMonth, formatHours, formatWeekdayShort} from "@/collaborator-portal/format";
import {portalNewRequestHref} from "@/collaborator-portal/routes";
import type {TimesheetDay} from "@/collaborator-portal/types";

type Filter = "all" | "attention";

const needsAttention = (day: TimesheetDay) => day.status === "MISSING_PUNCH" || day.status === "ADJUSTMENT_PENDING";

function Punches({punches}: {punches: string[]}) {
    if (punches.length === 0) return <span className="text-muted">—</span>;
    return <span className="tabular-nums">{punches.join("  ·  ")}</span>;
}

function AdjustLink({day}: {day: TimesheetDay}) {
    if (day.status !== "MISSING_PUNCH") return null;
    return (
        <Link href={`${portalNewRequestHref}?tipo=ajuste&dia=${day.date}`} className="cp-link">
            Pedir ajuste
        </Link>
    );
}

/** Espelho de ponto: todas as marcações do mês, o saldo de cada dia e o que falta resolver. */
export function Timesheet({days}: {days: TimesheetDay[]}) {
    const [filter, setFilter] = useState<Filter>("all");
    const attention = days.filter(needsAttention);
    const visible = filter === "all" ? days : attention;

    return (
        <>
            <FilterChips
                label="Filtrar dias"
                value={filter}
                onChange={setFilter}
                options={[
                    {value: "all", label: "Todos os dias", count: days.length},
                    {value: "attention", label: "Pendências", count: attention.length},
                ]}
            />

            {visible.length === 0 ? <p className="cp-muted mt-6">Nenhuma pendência no mês. Tudo certo!</p> : null}

            {/* Desktop: tabela */}
            <div className="mt-5 overflow-hidden rounded-lg border border-line max-lg:hidden">
                <table className="cp-table">
                    <thead>
                        <tr>
                            <th>Dia</th>
                            <th>Marcações</th>
                            <th className="text-right!">Trabalhado</th>
                            <th className="text-right!">Saldo</th>
                            <th>Situação</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visible.map((day) => {
                            const status = timesheetStatus[day.status];
                            return (
                                <tr key={day.date}>
                                    <td className="whitespace-nowrap">
                                        <span className="font-medium tabular-nums">{formatDayMonth(day.date)}</span>
                                        <span className="ml-2 text-muted">{formatWeekdayShort(day.date)}</span>
                                    </td>
                                    <td>
                                        <Punches punches={day.punches}/>
                                        {day.note ? <p className="mt-1 text-small text-muted">{day.note}</p> : null}
                                    </td>
                                    <td className="text-right tabular-nums">{day.workedMinutes ? formatHours(day.workedMinutes) : "—"}</td>
                                    <td className="text-right">
                                        <Balance minutes={day.balanceMinutes}/>
                                    </td>
                                    <td>
                                        <div className="flex flex-col items-start gap-1.5">
                                            <StatusBadge tone={status.tone} className="cp-badge">
                                                {status.label}
                                            </StatusBadge>
                                            <AdjustLink day={day}/>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Celular: um cartão por dia */}
            <ul className="mt-5 flex flex-col gap-3 lg:hidden">
                {visible.map((day) => {
                    const status = timesheetStatus[day.status];
                    return (
                        <li key={day.date} className="cp-card px-4 py-3.5">
                            <div className="flex items-center justify-between gap-3">
                                <p className="text-body text-ink">
                                    <span className="font-medium tabular-nums">{formatDayMonth(day.date)}</span>
                                    <span className="ml-2 text-muted">{formatWeekdayShort(day.date)}</span>
                                </p>
                                <StatusBadge tone={status.tone} className="cp-badge">
                                    {status.label}
                                </StatusBadge>
                            </div>
                            <p className="mt-2 text-ui text-ink">
                                <Punches punches={day.punches}/>
                            </p>
                            {day.workedMinutes ? (
                                <p className="mt-1 text-small text-muted">
                                    {formatHours(day.workedMinutes)} trabalhadas · saldo <Balance minutes={day.balanceMinutes}/>
                                </p>
                            ) : null}
                            {day.note ? <p className="mt-2 text-small text-muted">{day.note}</p> : null}
                            {day.status === "MISSING_PUNCH" ? (
                                <div className="mt-2">
                                    <AdjustLink day={day}/>
                                </div>
                            ) : null}
                        </li>
                    );
                })}
            </ul>
        </>
    );
}
