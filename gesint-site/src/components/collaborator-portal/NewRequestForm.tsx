"use client";

import {useRouter, useSearchParams} from "next/navigation";
import {useRef, useState, type FormEvent} from "react";

import {FormNotice, SelectField, TextAreaField, TextField} from "@/components/forms";
import {Button, ButtonLink} from "@/components/ui";
import {newRequestId, portalAction} from "@/collaborator-portal/api";
import {portalNav} from "@/collaborator-portal/routes";

const requestsHref = portalNav[3].href;

/** Qual marcação corrigir. "Não sei" deixa o RH ver o horário e o sistema encaixar pela ordem do dia. */
const slots: {label: string; value: string}[] = [
    {label: "Entrada", value: "IN"},
    {label: "Início do intervalo", value: "BREAK_START"},
    {label: "Fim do intervalo", value: "BREAK_END"},
    {label: "Saída", value: "OUT"},
    {label: "Não sei qual", value: "AUTO"},
];

/**
 * Pedido de ajuste de ponto: o dia vem preenchido quando o pedido parte do espelho (`?dia=aaaa-mm-dd`).
 * Vai para Gestão de Ponto › Solicitações de ajuste, no ERP, e a resposta do RH aparece em Solicitações.
 */
export function NewRequestForm() {
    const router = useRouter();
    const params = useSearchParams();
    const [day, setDay] = useState(params.get("dia") ?? "");
    const [sent, setSent] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const requestId = useRef(newRequestId());

    async function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const slotLabel = String(form.get("marcacao") ?? "");
        const time = String(form.get("horario") ?? "");
        const reason = String(form.get("motivo") ?? "").trim();
        if (!day || !slotLabel || !time || !reason) {
            setError("Preencha o dia, a marcação, o horário correto e o motivo.");
            return;
        }
        setSending(true);
        setError(null);
        const result = await portalAction("/solicitacoes", {
            body: {date: day, time, slot: slots.find((slot) => slot.label === slotLabel)?.value ?? "AUTO", reason, requestId: requestId.current},
        });
        setSending(false);
        if (!result.ok) {
            setError(result.message);
            return;
        }
        setSent(true);
        router.refresh();
    }

    if (sent) {
        return (
            <div className="cp-card px-5 py-6 md:px-8 md:py-8">
                <p className="cp-callout cp-callout--success">Pedido de ajuste de ponto enviado. O RH responde por aqui e você acompanha em Solicitações.</p>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <ButtonLink href={requestsHref}>Ver minhas solicitações</ButtonLink>
                    <Button
                        variant="outline"
                        onClick={() => {
                            requestId.current = newRequestId();
                            setDay("");
                            setSent(false);
                        }}
                    >
                        Fazer outro pedido
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <form noValidate onSubmit={onSubmit} className="cp-card flex flex-col gap-5 px-5 py-6 md:px-8 md:py-8">
            <h2 className="cp-section-title">Ajuste de ponto</h2>
            <p className="-mt-3 text-ui text-muted">Esqueceu ou errou uma marcação? Informe o horário certo e o motivo.</p>
            <div className="grid gap-5 sm:grid-cols-2">
                <TextField label="Dia" type="date" name="dia" value={day} max={todayIso()} onChange={(event) => setDay(event.target.value)} required/>
                <TextField label="Horário correto" type="time" name="horario" required/>
            </div>
            <SelectField label="Qual marcação" name="marcacao" options={slots.map((slot) => slot.label)} required defaultValue=""/>
            <TextAreaField label="Motivo" name="motivo" placeholder="Ex.: esqueci de registrar a saída" maxLength={4000} required/>
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            <div className="flex flex-col gap-3 sm:flex-row">
                <Button type="submit" disabled={sending}>
                    {sending ? "Enviando…" : "Enviar ao RH"}
                </Button>
                <ButtonLink href={requestsHref} variant="outline" className="justify-center">
                    Cancelar
                </ButtonLink>
            </div>
        </form>
    );
}

function todayIso(): string {
    return new Intl.DateTimeFormat("en-CA", {timeZone: "America/Sao_Paulo"}).format(new Date());
}
