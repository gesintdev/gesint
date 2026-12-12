"use client";

import {useState, type ComponentType} from "react";

import {FormNotice} from "@/components/forms";
import {CheckIcon, ClockIcon, CoffeeIcon, EnterIcon, LogoutIcon} from "@/components/collaborator-portal/icons";
import {PortalCard} from "@/components/collaborator-portal/PortalCard";
import {Button} from "@/components/ui";
import type {PunchKind, TodayPunch, TodaySchedule} from "@/collaborator-portal/types";
import {pad2, timeOf, useNow} from "@/collaborator-portal/use-now";

type Step = {kind: PunchKind; label: string; action: string; done: string; expected: (s: TodaySchedule) => string; icon: ComponentType<{className?: string}>};

const steps: Step[] = [
    {kind: "IN", label: "Entrada", action: "Registrar entrada", done: "Entrada", expected: (s) => s.start, icon: EnterIcon},
    {kind: "BREAK_START", label: "Início do intervalo", action: "Iniciar intervalo", done: "Início do intervalo", expected: (s) => s.breakStart, icon: CoffeeIcon},
    {kind: "BREAK_END", label: "Fim do intervalo", action: "Voltar do intervalo", done: "Fim do intervalo", expected: (s) => s.breakEnd, icon: CoffeeIcon},
    {kind: "OUT", label: "Saída", action: "Registrar saída", done: "Saída", expected: (s) => s.end, icon: LogoutIcon},
];

function statusText(punches: TodayPunch[]): string {
    const last = punches[punches.length - 1];
    if (!last) return "Você ainda não registrou sua entrada hoje.";
    if (last.kind === "IN") return `Entrada às ${last.time}. Bom trabalho!`;
    if (last.kind === "BREAK_START") return `Intervalo desde ${last.time}. Bom descanso!`;
    if (last.kind === "BREAK_END") return `De volta às ${last.time}.`;
    return "Jornada de hoje encerrada. Até amanhã!";
}

/**
 * Registro de ponto do dia: relógio, próxima marcação com confirmação e a linha das quatro marcações.
 * Hoje só guarda na tela (dados fictícios). Na integração, confirmar chama o registro de ponto do backend,
 * com a foto obrigatória.
 */
export function ClockCard({schedule, initialPunches}: {schedule: TodaySchedule; initialPunches: TodayPunch[]}) {
    const now = useNow();
    const [punches, setPunches] = useState<TodayPunch[]>(initialPunches);
    const [pendingTime, setPendingTime] = useState<string | null>(null);
    const [registered, setRegistered] = useState<string | null>(null);
    const next = steps[punches.length];

    const confirm = () => {
        if (!next || !pendingTime) return;
        setPunches((list) => [...list, {kind: next.kind, time: pendingTime}]);
        setRegistered(`${next.done} registrada às ${pendingTime}. O registro já aparece no seu espelho de ponto.`);
        setPendingTime(null);
    };

    return (
        <PortalCard title="Seu dia de trabalho" icon={<ClockIcon/>} className="h-full">
            <p className="cp-clock" aria-live="off">
                {now ? `${pad2(now.getHours())}:${pad2(now.getMinutes())}` : "--:--"}
                <span className="cp-clock__seconds">{now ? pad2(now.getSeconds()) : "--"}</span>
            </p>
            <p className="mt-3 text-lead text-ink">{statusText(punches)}</p>

            <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
                {next && !pendingTime ? (
                    <Button
                        className="gap-2.5 sm:w-auto"
                        disabled={!now}
                        onClick={() => {
                            setRegistered(null);
                            setPendingTime(now ? timeOf(now) : null);
                        }}
                    >
                        <next.icon/>
                        {next.action}
                    </Button>
                ) : null}
                {next && pendingTime ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <Button className="gap-2.5" onClick={confirm}>
                            <CheckIcon/>
                            Confirmar {next.label.toLowerCase()} às {pendingTime}
                        </Button>
                        <Button variant="outline" onClick={() => setPendingTime(null)}>
                            Cancelar
                        </Button>
                    </div>
                ) : null}
                {!next ? (
                    <span className="cp-callout cp-callout--success items-center">
                        <CheckIcon/>
                        Todas as marcações de hoje foram feitas.
                    </span>
                ) : null}
                <p className="cp-muted sm:border-l sm:border-line sm:pl-4">
                    Jornada prevista: <span className="text-ink tabular-nums">{schedule.start} – {schedule.end}</span>
                </p>
            </div>

            <div className="mt-4">
                <FormNotice show={Boolean(registered)} tone="success">
                    {registered}
                </FormNotice>
            </div>

            <ol className="cp-steps mt-7" aria-label="Marcações de hoje">
                {steps.map((step, index) => {
                    const punch = punches[index];
                    const isNext = index === punches.length;
                    const state = punch ? "cp-step--done" : isNext ? "cp-step--next" : "";
                    return (
                        <li key={step.kind} className={`cp-step ${state}`}>
                            <span className="cp-step__dot">
                                {punch ? <CheckIcon className="size-4"/> : <step.icon className="size-[18px]"/>}
                            </span>
                            <span className="cp-step__label">{step.label}</span>
                            <span className="cp-step__meta">
                                {punch ? punch.time : isNext ? `Previsto ${step.expected(schedule)}` : step.expected(schedule)}
                            </span>
                        </li>
                    );
                })}
        </ol>
        </PortalCard>
    );
}
