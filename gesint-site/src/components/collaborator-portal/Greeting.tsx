"use client";

import {useNow} from "@/collaborator-portal/use-now";

function greetingFor(hour: number): string {
    if (hour < 12) return "Bom dia";
    if (hour < 18) return "Boa tarde";
    return "Boa noite";
}

/** "Bom dia, Mariana." conforme a hora de quem abre a página. */
export function Greeting({firstName}: {firstName: string}) {
    const now = useNow();
    return <>{now ? greetingFor(now.getHours()) : "Olá"}, {firstName}.</>;
}

/** "Sexta-feira, 11 de dezembro". */
export function TodayLabel() {
    const now = useNow();
    if (!now) return <span className="invisible">—</span>;
    const text = new Intl.DateTimeFormat("pt-BR", {weekday: "long", day: "numeric", month: "long"}).format(now);
    return <>{text.charAt(0).toUpperCase() + text.slice(1)}</>;
}
