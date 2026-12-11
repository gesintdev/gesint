import type {Metadata} from "next";

import {Balance} from "@/components/collaborator-portal/Balance";
import {CalendarIcon, ChartIcon, SunIcon, WalletIcon} from "@/components/collaborator-portal/icons";
import {PortalCard, PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {portalData} from "@/collaborator-portal/data";
import {formatDayMonth, formatHours, formatLongDay} from "@/collaborator-portal/format";

export const metadata: Metadata = {title: "Minha jornada"};

/** Minha jornada: escala, banco de horas com cada lançamento, meses fechados e feriados. */
export default function CollaboratorJourneyPage() {
    const collaborator = portalData.collaborator();
    const summary = portalData.monthSummary();
    const hourBank = portalData.hourBank();

    return (
        <>
            <PortalPageHead kicker="Minha jornada" title="Horários e banco de horas" subtitle="Sua escala e de onde vem cada minuto do seu saldo."/>

            <div className="mt-7 grid gap-5 md:mt-9 lg:grid-cols-2">
                <PortalCard title="Sua escala" icon={<CalendarIcon/>}>
                    <p className="cp-muted">{collaborator.scheduleName}</p>
                    <ul className="mt-2">
                        {portalData.schedule().map((day) => (
                            <li key={day.weekday} className="cp-row">
                                <span className="w-24 shrink-0 text-ui text-ink">{day.weekday}</span>
                                {day.start ? (
                                    <span className="flex-1 text-ui text-ink tabular-nums">
                                        {day.start} – {day.end}
                                        <span className="ml-2 text-small text-muted">
                                            intervalo {day.breakStart}–{day.breakEnd}
                                        </span>
                                    </span>
                                ) : (
                                    <span className="flex-1 text-ui text-muted">Folga</span>
                                )}
                            </li>
                        ))}
                    </ul>
                </PortalCard>

                <PortalCard title="Banco de horas" icon={<WalletIcon/>}>
                    <div className="flex items-end justify-between gap-4">
                        <div>
                            <p className="cp-muted">Saldo atual</p>
                            <Balance minutes={summary.hourBankMinutes} className="mt-1 block text-section-sm leading-display font-light tracking-section"/>
                        </div>
                        <p className="max-w-48 text-right text-small text-muted">Ajustes em análise só entram no saldo depois de aprovados.</p>
                    </div>
                    <ul className="mt-4">
                        {hourBank.map((entry) => (
                            <li key={entry.date + entry.description} className="cp-row">
                                <span className="w-12 shrink-0 text-small text-muted tabular-nums">{formatDayMonth(entry.date)}</span>
                                <span className="min-w-0 flex-1 text-ui text-ink">{entry.description}</span>
                                <Balance minutes={entry.minutes} className="text-ui font-medium"/>
                            </li>
                        ))}
                    </ul>
                </PortalCard>
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <PortalCard title="Meses fechados" icon={<ChartIcon/>}>
                    <ul>
                        {portalData.monthHistory().map((month) => (
                            <li key={month.month} className="cp-row">
                                <span className="min-w-0 flex-1">
                                    <span className="block text-ui text-ink">{month.month}</span>
                                    <span className="block text-small text-muted">
                                        {formatHours(month.workedMinutes)} de {formatHours(month.expectedMinutes)}
                                        {month.absences ? ` · ${month.absences} falta abonada` : ""}
                                    </span>
                                </span>
                                <Balance minutes={month.balanceMinutes} className="text-ui font-medium"/>
                            </li>
                        ))}
                    </ul>
                </PortalCard>

                <PortalCard title="Próximos feriados" icon={<SunIcon/>}>
                    <ul>
                        {portalData.holidays().map((holiday) => (
                            <li key={holiday.date} className="cp-row">
                                <span className="min-w-0 flex-1">
                                    <span className="block text-ui text-ink">{holiday.name}</span>
                                    <span className="block text-small text-muted">{formatLongDay(holiday.date)}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </PortalCard>
            </div>
        </>
    );
}
