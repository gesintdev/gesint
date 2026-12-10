"use client";

import {useMemo} from "react";

import {
    isSameDay,
    localDateKey,
    monthMatrix,
    monthTitle,
    startOfDay,
    visibleWeekHighlightDays,
    weekdayShortLabels,
} from "@/modules/cfg/settings/agenda/lib/agenda-calendar.util";
import {ChevronLeft, ChevronRight, Plus} from "@/shared/components/icons";
import {InputCheckbox} from "@/shared/components/ui/input/index";

type AgendaSidebarProps = {
    visibleMonth: Date;
    selectedDate: Date;
    anchorDate: Date;
    onVisibleMonthChange: (_date: Date) => void;
    onSelectDate: (_date: Date) => void;
};

export function AgendaSidebar({
    visibleMonth,
    selectedDate,
    anchorDate,
    onVisibleMonthChange,
    onSelectDate,
}: AgendaSidebarProps) {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const weeks = monthMatrix(year, month);
    const today = startOfDay(new Date());
    const labels = weekdayShortLabels();
    const highlightedWeek = useMemo(() => visibleWeekHighlightDays(anchorDate), [anchorDate]);

    const isInVisibleWeek = (day: Date) => highlightedWeek.some((item) => isSameDay(item, day));

    return (
        <aside className="flex w-60 shrink-0 flex-col gap-4 border-r border-base-content/8 bg-base-200/35 p-3.5">
            <div>
                <h4 className="text-[13px] font-semibold text-base-content">Calendário</h4>
                <div className="mt-3 rounded-xl border border-base-content/8 bg-base-100 p-2.5">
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
                            const inMonth = day.getMonth() === month;
                            const selected = isSameDay(day, selectedDate);
                            const isToday = isSameDay(day, today);
                            const inWeek = isInVisibleWeek(day);
                            return (
                                <button
                                    key={localDateKey(day)}
                                    type="button"
                                    onClick={() => onSelectDate(day)}
                                    className={[
                                        "aspect-square rounded-full text-xs transition-colors",
                                        inMonth ? "text-base-content" : "text-base-content/30",
                                        selected
                                            ? "bg-primary font-semibold text-primary-content"
                                            : isToday
                                              ? "font-semibold text-primary ring-1 ring-primary"
                                              : inWeek
                                                ? "bg-primary/8"
                                                : "hover:bg-base-200",
                                    ].join(" ")}
                                >
                                    {day.getDate()}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="grid gap-3">
                <button
                    type="button"
                    className="flex items-center gap-2 px-1 py-1 text-[13px] text-base-content/45"
                    disabled
                >
                    <Plus className="size-3.5" strokeWidth={2} />
                    Adicionar calendário
                </button>
                <div>
                    <p className="px-1 text-xs font-semibold text-base-content/70">Meus calendários</p>
                    <InputCheckbox
                        checked
                        readOnly
                        size="xs"
                        label={
                            <span className="inline-flex items-center gap-2">
                                <span className="size-2 rounded-full bg-primary" aria-hidden />
                                Calendário
                            </span>
                        }
                        className="mt-2 rounded-lg px-1 py-1.5"
                        labelClassName="text-[13px]"
                    />
                </div>
            </div>
        </aside>
    );
}
