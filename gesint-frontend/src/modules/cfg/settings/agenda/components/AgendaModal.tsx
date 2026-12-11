"use client";

import {useQuery} from "@tanstack/react-query";
import {useEffect, useMemo, useState} from "react";

import {agendaKeys} from "@/modules/cfg/settings/agenda/agenda.query";
import {AgendaDayTimeline} from "@/modules/cfg/settings/agenda/components/AgendaDayTimeline";
import {AgendaEventFormDialog} from "@/modules/cfg/settings/agenda/components/AgendaEventFormDialog";
import {AgendaSidebar} from "@/modules/cfg/settings/agenda/components/AgendaSidebar";
import {AgendaWeekGrid} from "@/modules/cfg/settings/agenda/components/AgendaWeekGrid";
import type {AgendaEvent} from "@/modules/cfg/settings/agenda/dto/agenda-event.dto";
import {
    addDays,
    agendaQueryBounds,
    isSameDay,
    localDateKey,
    startOfDay,
    startOfWorkWeek,
    workWeekRangeLabel,
} from "@/modules/cfg/settings/agenda/lib/agenda-calendar.util";
import {agendaEventService} from "@/modules/cfg/settings/agenda/services/agenda-event.service";
import {Calendar, ChevronLeft, ChevronRight} from "@/shared/components/icons";
import {Button} from "@/shared/components/ui/Button";
import { LineContainer } from "@/shared/components/ui/line-container/LineContainer";
import {Modal} from "@/shared/components/ui/Modal";
import {AppException} from "@/shared/exceptions";

type AgendaModalProps = {
    open: boolean;
    onClose: () => void;
};

/** Hora sugerida ao criar evento num dia que não é hoje. */
const NEW_EVENT_DEFAULT_HOUR = 9;

export function AgendaModal({open, onClose}: AgendaModalProps) {
    const [anchorDate, setAnchorDate] = useState(() => startOfDay(new Date()));
    const [visibleMonth, setVisibleMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const [formOpen, setFormOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<AgendaEvent | null>(null);
    const [slotStart, setSlotStart] = useState<Date | null>(null);

    const bounds = useMemo(() => agendaQueryBounds(anchorDate, visibleMonth), [anchorDate, visibleMonth]);

    const eventsQuery = useQuery({
        queryKey: agendaKeys.range(bounds.from, bounds.to),
        queryFn: () => agendaEventService.listInRange(bounds.from, bounds.to),
        enabled: open,
    });
    const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data]);
    const eventDayKeys = useMemo(
        () => new Set(events.map((event) => localDateKey(new Date(event.startsAt)))),
        [events],
    );

    useEffect(() => {
        if (open) {
            const today = startOfDay(new Date());
            setAnchorDate(today);
            setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
            return;
        }
        setFormOpen(false);
        setEditingEvent(null);
        setSlotStart(null);
    }, [open]);

    const goToToday = () => {
        const today = startOfDay(new Date());
        setAnchorDate(today);
        setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    };

    const selectDate = (date: Date) => {
        setAnchorDate(startOfDay(date));
        setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    };

    const openCreate = (slot?: Date) => {
        setEditingEvent(null);
        setSlotStart(slot ?? null);
        setFormOpen(true);
    };

    /** "Novo evento" do rodapé: hoje usa o horário atual; outro dia selecionado começa às 9h dele. */
    const openCreateForSelectedDay = () => {
        if (isSameDay(anchorDate, new Date())) {
            openCreate();
            return;
        }
        const slot = new Date(anchorDate);
        slot.setHours(NEW_EVENT_DEFAULT_HOUR, 0, 0, 0);
        openCreate(slot);
    };

    const openEdit = (event: AgendaEvent) => {
        setSlotStart(null);
        setEditingEvent(event);
        setFormOpen(true);
    };

    return (
        <>
            <Modal
                open={open}
                onClose={onClose}
                title="Agenda"
                subtitle="Registros pessoais"
                icon={<Calendar className="size-4" strokeWidth={2} />}
                size="full"
                padded={false}
                scroll={false}
                bodyClassName="flex flex-col overflow-hidden"
                footer={
                    <div className="flex flex-wrap items-center gap-(--gesint-space)">
                        <Button type="button" variant="outline" onClick={goToToday}>
                            Hoje
                        </Button>
                        {/* Navegação por semana só existe na grade do desktop. */}
                        <div className="flex items-center gap-(--gesint-space) max-lg:hidden">
                            <Button
                                type="button"
                                variant="ghost"
                                aria-label="Semana anterior"
                                leftIcon={<ChevronLeft className="size-4" />}
                                onClick={() => setAnchorDate((prev) => addDays(startOfWorkWeek(prev), -7))}
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                aria-label="Próxima semana"
                                leftIcon={<ChevronRight className="size-4" />}
                                onClick={() => setAnchorDate((prev) => addDays(startOfWorkWeek(prev), 7))}
                            />
                            <p className="text-[13px] font-semibold text-base-content">{workWeekRangeLabel(anchorDate)}</p>
                        </div>
                        <LineContainer>
                            <span className="inline-flex h-9 items-center rounded-lg border border-base-content/10 bg-base-100 px-3 text-xs font-medium text-base-content/70 max-lg:hidden">
                                Semana de trabalho
                            </span>
                            <Button
                                type="button"
                                leftIcon={<Calendar className="size-4" strokeWidth={2} />}
                                onClick={openCreateForSelectedDay}
                            >
                                Novo evento
                            </Button>
                        </LineContainer>
                    </div>
                }
            >
                {eventsQuery.isError ? (
                    <p className="px-4 py-3 text-sm font-medium text-error">
                        {eventsQuery.error instanceof AppException
                            ? eventsQuery.error.displayMessage
                            : "Não foi possível carregar a agenda."}
                    </p>
                ) : null}

                {/* Desktop: mini calendário + grade da semana. Celular: calendário + linha do tempo do dia. */}
                <div className="flex min-h-0 flex-1 max-lg:hidden">
                    <AgendaSidebar
                        visibleMonth={visibleMonth}
                        selectedDate={anchorDate}
                        anchorDate={anchorDate}
                        eventDayKeys={eventDayKeys}
                        onVisibleMonthChange={setVisibleMonth}
                        onSelectDate={selectDate}
                    />

                    <div className="flex min-w-0 flex-1 flex-col">
                        <AgendaWeekGrid
                            anchorDate={anchorDate}
                            events={events}
                            onSlotClick={openCreate}
                            onEventClick={openEdit}
                        />
                    </div>
                </div>

                <AgendaDayTimeline
                    className="lg:hidden"
                    visibleMonth={visibleMonth}
                    selectedDate={anchorDate}
                    events={events}
                    eventDayKeys={eventDayKeys}
                    loading={eventsQuery.isPending}
                    onVisibleMonthChange={setVisibleMonth}
                    onSelectDate={selectDate}
                    onEventClick={openEdit}
                />
            </Modal>

            <AgendaEventFormDialog
                open={formOpen}
                event={editingEvent}
                initialSlotStart={slotStart}
                onClose={() => {
                    setFormOpen(false);
                    setEditingEvent(null);
                    setSlotStart(null);
                }}
            />
        </>
    );
}
