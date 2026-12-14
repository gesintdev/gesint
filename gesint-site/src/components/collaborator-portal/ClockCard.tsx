"use client";

import {useRouter} from "next/navigation";
import {useState, type ComponentType} from "react";

import {FormNotice} from "@/components/forms";
import {CheckIcon, ClockIcon, CoffeeIcon, EnterIcon, LogoutIcon} from "@/components/collaborator-portal/icons";
import {PortalCard} from "@/components/collaborator-portal/PortalCard";
import {SelfiePreview, useSelfieCamera} from "@/components/collaborator-portal/SelfieCamera";
import {Button} from "@/components/ui";
import {portalAction} from "@/collaborator-portal/api";
import type {ClockContext, PunchKind, TodayPunch, TodaySchedule} from "@/collaborator-portal/types";
import {pad2, timeOf, useNow} from "@/collaborator-portal/use-now";

type Step = {kind: PunchKind; label: string; action: string; done: string; expected: (s: TodaySchedule) => string | undefined; icon: ComponentType<{className?: string}>};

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

type Position = {latitude: number; longitude: number; accuracy: number};

/** Localização do aparelho, só quando a empresa exige. */
function currentPosition(): Promise<Position | null> {
    if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
    return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
            ({coords}) => resolve({latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy}),
            () => resolve(null),
            {enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000},
        );
    });
}

/**
 * Registro de ponto do dia: relógio, próxima marcação com confirmação e a linha das quatro marcações.
 * Confirmar grava no backend com o horário do servidor; a tela mostra o horário que ficou registrado.
 */
export function ClockCard({context}: {context: ClockContext}) {
    const router = useRouter();
    const now = useNow();
    const [punches, setPunches] = useState<TodayPunch[]>(context.punches);
    const [pendingTime, setPendingTime] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const [registered, setRegistered] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const next = steps[punches.length];
    const schedule = context.schedule;
    const camera = useSelfieCamera(context.requirePhoto && Boolean(pendingTime));

    const confirm = async () => {
        if (!next || !pendingTime || sending) return;
        setSending(true);
        setError(null);
        const form = new FormData();
        if (context.requirePhoto) {
            const photo = camera.status === "ready" ? await camera.capture() : null;
            if (!photo) {
                setSending(false);
                setError("Sua empresa pede uma foto em cada registro. Espere a câmera abrir e tente de novo.");
                return;
            }
            form.set("photo", photo, "selfie-ponto.jpg");
        }
        let position: Position | null = null;
        if (context.requireLocation) {
            position = await currentPosition();
            if (!position) {
                setSending(false);
                setError("Sua empresa pede a localização no registro do ponto. Permita o acesso à localização no navegador e tente de novo.");
                return;
            }
        }
        if (position) {
            form.set("latitude", String(position.latitude));
            form.set("longitude", String(position.longitude));
            form.set("accuracy", String(position.accuracy));
        }
        const result = await portalAction<{punches: string[]}>("/ponto", {body: form});
        setSending(false);
        if (!result.ok) {
            setError(result.message);
            return;
        }
        const saved = result.data.punches.map((time, index) => ({kind: steps[index].kind, time}));
        const last = saved[saved.length - 1];
        setPunches(saved);
        setPendingTime(null);
        setRegistered(`${steps[saved.length - 1]?.done ?? next.done} registrada às ${last?.time ?? pendingTime}. O registro já aparece no seu espelho de ponto.`);
        router.refresh();
    };

    return (
        <PortalCard title="Seu dia de trabalho" icon={<ClockIcon/>} className="h-full">
            <p className="cp-clock" aria-live="off">
                {now ? `${pad2(now.getHours())}:${pad2(now.getMinutes())}` : "--:--"}
                <span className="cp-clock__seconds">{now ? pad2(now.getSeconds()) : "--"}</span>
            </p>
            <p className="mt-3 text-lead text-ink">{statusText(punches)}</p>

            {context.requirePhoto && next && pendingTime ? (
                <div className="mt-6 flex flex-col gap-2">
                    <SelfiePreview videoRef={camera.videoRef} status={camera.status}/>
                    <p className="cp-muted">Sua empresa pede uma foto em cada registro. Centralize o rosto e confirme.</p>
                </div>
            ) : null}

            <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
                {next && !pendingTime ? (
                    <Button
                        className="gap-2.5 sm:w-auto"
                        disabled={!now}
                        onClick={() => {
                            setRegistered(null);
                            setError(null);
                            setPendingTime(now ? timeOf(now) : null);
                        }}
                    >
                        <next.icon/>
                        {next.action}
                    </Button>
                ) : null}
                {next && pendingTime ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <Button className="gap-2.5" onClick={confirm} disabled={sending || (context.requirePhoto && camera.status !== "ready")}>
                            <CheckIcon/>
                            {sending ? "Registrando…" : `Confirmar ${next.label.toLowerCase()} às ${pendingTime}`}
                        </Button>
                        <Button variant="outline" onClick={() => setPendingTime(null)} disabled={sending}>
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
                {schedule ? (
                    <p className="cp-muted sm:border-l sm:border-line sm:pl-4">
                        Jornada prevista: <span className="text-ink tabular-nums">{schedule.start} – {schedule.end}</span>
                    </p>
                ) : (
                    <p className="cp-muted sm:border-l sm:border-line sm:pl-4">Sem jornada prevista para hoje.</p>
                )}
            </div>

            <div className="mt-4 flex flex-col gap-3">
                <FormNotice show={Boolean(registered)} tone="success">
                    {registered}
                </FormNotice>
                <FormNotice show={Boolean(error)} role="alert">
                    {error}
                </FormNotice>
            </div>

            <ol className="cp-steps mt-7" aria-label="Marcações de hoje">
                {steps.map((step, index) => {
                    const punch = punches[index];
                    const isNext = index === punches.length;
                    const state = punch ? "cp-step--done" : isNext ? "cp-step--next" : "";
                    const expected = schedule ? step.expected(schedule) : undefined;
                    return (
                        <li key={step.kind} className={`cp-step ${state}`}>
                            <span className="cp-step__dot">
                                {punch ? <CheckIcon className="size-4"/> : <step.icon className="size-[18px]"/>}
                            </span>
                            <span className="cp-step__label">{step.label}</span>
                            <span className="cp-step__meta">
                                {punch ? punch.time : expected ? (isNext ? `Previsto ${expected}` : expected) : "—"}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </PortalCard>
    );
}
