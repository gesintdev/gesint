"use client";

import {useEffect, useState} from "react";

/** Hora atual, atualizada a cada segundo. `null` antes de montar (o servidor não sabe a hora de quem abre). */
export function useNow(): Date | null {
    const [now, setNow] = useState<Date | null>(null);
    useEffect(() => {
        const tick = () => setNow(new Date());
        tick();
        const timer = window.setInterval(tick, 1000);
        return () => window.clearInterval(timer);
    }, []);
    return now;
}

export const pad2 = (value: number) => String(value).padStart(2, "0");

export const timeOf = (date: Date) => `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
