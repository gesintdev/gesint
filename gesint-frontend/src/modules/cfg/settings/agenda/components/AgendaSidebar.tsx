"use client";

import {useMemo} from "react";

import {AgendaMonthCalendar} from "@/modules/cfg/settings/agenda/components/AgendaMonthCalendar";
import {visibleWeekHighlightDays} from "@/modules/cfg/settings/agenda/lib/agenda-calendar.util";
import {Plus} from "@/shared/components/icons";
import {InputCheckbox} from "@/shared/components/ui/input/index";

type AgendaSidebarProps = {
    visibleMonth: Date;
    selectedDate: Date;
    anchorDate: Date;
    eventDayKeys?: ReadonlySet<string>;
    onVisibleMonthChange: (_date: Date) => void;
    onSelectDate: (_date: Date) => void;
};

export function AgendaSidebar({
    visibleMonth,
    selectedDate,
    anchorDate,
    eventDayKeys,
    onVisibleMonthChange,
    onSelectDate,
}: AgendaSidebarProps) {
    const highlightedWeek = useMemo(() => visibleWeekHighlightDays(anchorDate), [anchorDate]);

    return (
        <aside className="flex w-60 shrink-0 flex-col gap-4 border-r border-base-content/8 bg-base-200/35 p-3.5">
            <div>
                <h4 className="text-[13px] font-semibold text-base-content">Calendário</h4>
                <AgendaMonthCalendar
                    className="mt-3"
                    visibleMonth={visibleMonth}
                    selectedDate={selectedDate}
                    highlightedDays={highlightedWeek}
                    eventDayKeys={eventDayKeys}
                    onVisibleMonthChange={onVisibleMonthChange}
                    onSelectDate={onSelectDate}
                />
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
