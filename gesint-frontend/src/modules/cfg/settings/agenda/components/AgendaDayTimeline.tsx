"use client";

import clsx from "clsx";
import {useMemo} from "react";

import {AgendaMonthCalendar} from "@/modules/cfg/settings/agenda/components/AgendaMonthCalendar";
import type {AgendaEvent} from "@/modules/cfg/settings/agenda/dto/agenda-event.dto";
import {dayLongLabel, isSameDay} from "@/modules/cfg/settings/agenda/lib/agenda-calendar.util";
import {CheckCircle2, Circle} from "@/shared/components/icons";
import {SkeletonStack} from "@/shared/components/ui/SkeletonStack";

type AgendaDayTimelineProps = {
    visibleMonth: Date;
    selectedDate: Date;
    events: AgendaEvent[];
    eventDayKeys: ReadonlySet<string>;
    loading?: boolean;
    onVisibleMonthChange: (_date: Date) => void;
    onSelectDate: (_date: Date) => void;
    onEventClick: (_event: AgendaEvent) => void;
    className?: string;
};

type EventPhase = "done" | "now" | "next";

function formatClock(iso: string) {
    return new Date(iso).toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"});
}

function eventPhase(event: AgendaEvent, now: Date): EventPhase {
    if (new Date(event.endsAt) <= now) return "done";
    if (new Date(event.startsAt) <= now) return "now";
    return "next";
}

function PhaseIndicator({phase}: { phase: EventPhase }) {
    if (phase === "done") {
        return <CheckCircle2 className="size-4 text-success" strokeWidth={2} aria-label="Concluído" />;
    }
    if (phase === "now") {
        return (
            <span
                className="flex size-4 items-center justify-center rounded-full ring-2 ring-primary"
                aria-label="Em andamento"
            >
                <span className="size-1.5 rounded-full bg-primary" />
            </span>
        );
    }
    return <Circle className="size-4 text-base-content/35" strokeWidth={2} aria-hidden />;
}

/** Agenda no celular: mini calendário do mês e, abaixo, a linha do tempo do dia selecionado. */
export function AgendaDayTimeline({
    visibleMonth,
    selectedDate,
    events,
    eventDayKeys,
    loading = false,
    onVisibleMonthChange,
    onSelectDate,
    onEventClick,
    className,
}: AgendaDayTimelineProps) {
    const dayEvents = useMemo(
        () =>
            events
                .filter((event) => isSameDay(new Date(event.startsAt), selectedDate))
                .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
        [events, selectedDate],
    );
    const now = new Date();

    return (
        <div className={clsx("min-h-0 flex-1 overflow-y-auto p-3.5", className)}>
            <AgendaMonthCalendar
                visibleMonth={visibleMonth}
                selectedDate={selectedDate}
                eventDayKeys={eventDayKeys}
                onVisibleMonthChange={onVisibleMonthChange}
                onSelectDate={onSelectDate}
            />

            <h4 className="mt-5 mb-3 px-1 text-[13px] font-semibold text-base-content">
                {dayLongLabel(selectedDate)}
            </h4>

            {loading ? (
                <SkeletonStack count={3} rowClassName="h-14 rounded-xl" />
            ) : dayEvents.length === 0 ? (
                <p className="rounded-xl border border-dashed border-base-content/10 px-4 py-6 text-center text-[13px] text-base-content/50">
                    Nenhum evento neste dia.
                </p>
            ) : (
                <ol className="grid">
                    {dayEvents.map((event, index) => {
                        const phase = eventPhase(event, now);
                        const last = index === dayEvents.length - 1;
                        return (
                            <li key={event.id} className="grid grid-cols-[16px_44px_minmax(0,1fr)] gap-x-2.5">
                                <div className="flex flex-col items-center pt-3">
                                    <PhaseIndicator phase={phase} />
                                    {last ? null : <span className="mt-1 w-px flex-1 bg-base-content/12" aria-hidden />}
                                </div>
                                <div className="pt-2.5 text-[12px] leading-tight tabular-nums">
                                    <p className="font-semibold text-base-content">{formatClock(event.startsAt)}</p>
                                    <p className="mt-0.5 text-base-content/45">{formatClock(event.endsAt)}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onEventClick(event)}
                                    className={clsx(
                                        "mb-2 min-w-0 rounded-xl border px-3 py-2.5 text-left transition-colors",
                                        phase === "done"
                                            ? "border-base-content/8 bg-base-200/50 hover:bg-base-200"
                                            : "border-primary/20 bg-primary/10 hover:bg-primary/16",
                                    )}
                                >
                                    <p
                                        className={clsx(
                                            "truncate text-[13px] font-semibold leading-tight",
                                            phase === "done" ? "text-base-content/70" : "text-primary",
                                        )}
                                    >
                                        {event.title}
                                    </p>
                                    {event.location ? (
                                        <p className="mt-0.5 truncate text-[12px] leading-tight text-base-content/55">
                                            {event.location}
                                        </p>
                                    ) : null}
                                </button>
                            </li>
                        );
                    })}
                </ol>
            )}
        </div>
    );
}
