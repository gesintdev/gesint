"use client";

import clsx from "clsx";

import {
    isSameDay,
    localDateKey,
    monthMatrix,
    monthTitle,
    startOfDay,
    weekdayShortLabels,
} from "@/modules/cfg/settings/agenda/lib/agenda-calendar.util";
import {ChevronLeft, ChevronRight} from "@/shared/components/icons";

type AgendaMonthCalendarProps = {
    visibleMonth: Date;
    selectedDate: Date;
    /** Dias com fundo suave (ex.: semana exibida na grade do desktop). */
    highlightedDays?: Date[];
    /** Chaves `yyyy-MM-dd` dos dias que têm evento — recebem um ponto abaixo do número. */
    eventDayKeys?: ReadonlySet<string>;
    onVisibleMonthChange: (_date: Date) => void;
    onSelectDate: (_date: Date) => void;
    className?: string;
};

/** Mini calendário mensal da agenda (sidebar no desktop, topo da lista do dia no celular). */
export function AgendaMonthCalendar({
    visibleMonth,
    selectedDate,
    highlightedDays = [],
    eventDayKeys,
    onVisibleMonthChange,
    onSelectDate,
    className,
}: AgendaMonthCalendarProps) {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const weeks = monthMatrix(year, month);
    const today = startOfDay(new Date());
    const labels = weekdayShortLabels();

    return (
        <div className={clsx("rounded-xl border border-base-content/8 bg-base-100 p-2.5", className)}>
            <div className="mb-2 flex items-center justify-between gap-1">
                <button
                    type="button"
                    aria-label="Mês anterior"
                    className="gesint-btn gesint-btn--ghost gesint-btn--icon-only"
                    onClick={() => onVisibleMonthChange(new Date(year, month - 1, 1))}
                >
                    <ChevronLeft className="size-4" />
                </button>
                <p className="text-xs font-semibold capitalize">{monthTitle(year, month)}</p>
                <button
                    type="button"
                    aria-label="Próximo mês"
                    className="gesint-btn gesint-btn--ghost gesint-btn--icon-only"
                    onClick={() => onVisibleMonthChange(new Date(year, month + 1, 1))}
                >
                    <ChevronRight className="size-4" />
                </button>
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[9px] text-base-content/45">
                {labels.map((label, index) => (
                    <span key={`${label}-${index}`}>{label}</span>
                ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-0.5">
                {weeks.flat().map((day) => {
                    const key = localDateKey(day);
                    const inMonth = day.getMonth() === month;
                    const selected = isSameDay(day, selectedDate);
                    const isToday = isSameDay(day, today);
                    const inWeek = highlightedDays.some((item) => isSameDay(item, day));
                    const hasEvents = eventDayKeys?.has(key) ?? false;
                    return (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => onSelectDate(day)}
                            className={clsx(
                                "relative aspect-square rounded-full text-xs transition-colors",
                                inMonth ? "text-base-content" : "text-base-content/30",
                                selected
                                    ? "bg-primary font-semibold text-primary-content"
                                    : isToday
                                      ? "font-semibold text-primary ring-1 ring-primary"
                                      : inWeek
                                        ? "bg-primary/8"
                                        : "hover:bg-base-200",
                            )}
                        >
                            {day.getDate()}
                            {hasEvents ? (
                                <span
                                    aria-hidden
                                    className={clsx(
                                        "absolute bottom-[14%] left-1/2 size-1 -translate-x-1/2 rounded-full",
                                        selected ? "bg-primary-content" : "bg-primary",
                                    )}
                                />
                            ) : null}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
