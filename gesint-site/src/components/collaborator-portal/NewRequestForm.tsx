"use client";

import {useSearchParams} from "next/navigation";
import {useState, type ComponentType, type FormEvent} from "react";

import {FormNotice, TextAreaField, TextField} from "@/components/forms";
import {ClockIcon, FileIcon, MedicalIcon, SunIcon} from "@/components/collaborator-portal/icons";
import {requestTypeLabel} from "@/components/collaborator-portal/statuses";
import {Button, ButtonLink} from "@/components/ui";
import {portalNav} from "@/collaborator-portal/routes";
import type {RequestType} from "@/collaborator-portal/types";

const requestsHref = portalNav[3].href;

const types: {value: RequestType; param: string; hint: string; icon: ComponentType<{className?: string}>}[] = [
    {value: "TIME_ADJUSTMENT", param: "ajuste", hint: "Esqueceu ou errou uma marcação", icon: ClockIcon},
    {value: "VACATION", param: "ferias", hint: "Escolha o período de descanso", icon: SunIcon},
    {value: "LEAVE", param: "afastamento", hint: "Atestado médico ou licença", icon: MedicalIcon},
    {value: "DECLARATION", param: "declaracao", hint: "Vínculo, salário ou outra", icon: FileIcon},
];

/**
 * Nova solicitação: escolhe o tipo e preenche só o que ele precisa.
 * Demonstração: enviar só mostra a confirmação. Na integração, cada tipo chama a rota do módulo dono do assunto.
 */
export function NewRequestForm() {
    const params = useSearchParams();
    const initialType = types.find((type) => type.param === params.get("tipo"))?.value ?? null;
    const [type, setType] = useState<RequestType | null>(initialType);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState<string | null>(null);

    function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!event.currentTarget.checkValidity()) {
            setError("Preencha os campos obrigatórios.");
            return;
        }
        setError(null);
        setSent(true);
    }

    if (sent && type) {
        return (
            <div className="cp-card max-w-2xl px-5 py-6 md:px-8 md:py-8">
                <p className="cp-callout cp-callout--success">
                    Pedido de {requestTypeLabel[type].toLowerCase()} enviado. O RH responde por aqui e você acompanha em Solicitações.
                </p>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <ButtonLink href={requestsHref}>Ver minhas solicitações</ButtonLink>
                    <Button
                        variant="outline"
                        onClick={() => {
                            setSent(false);
                            setType(null);
                        }}
                    >
                        Fazer outro pedido
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-3xl">
            <h2 className="cp-section-title">O que você precisa?</h2>
            <div role="group" aria-label="Tipo de solicitação" className="mt-4 grid gap-3 sm:grid-cols-2">
                {types.map((option) => (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={type === option.value}
                        onClick={() => {
                            setType(option.value);
                            setError(null);
                        }}
                        className="cp-shortcut cursor-pointer text-left aria-pressed:border-brand aria-pressed:shadow-focus"
                    >
                        <span className="cp-icon-chip">
                            <option.icon/>
                        </span>
                        <span className="flex-1">
                            <span className="block font-medium">{requestTypeLabel[option.value]}</span>
                            <span className="block text-small text-muted">{option.hint}</span>
                        </span>
                    </button>
                ))}
            </div>

            {type ? (
                <form key={type} noValidate onSubmit={onSubmit} className="cp-card mt-6 flex flex-col gap-5 px-5 py-6 md:px-8 md:py-8">
                    <RequestFields type={type} day={params.get("dia") ?? ""}/>
                    <FormNotice show={Boolean(error)} role="alert">
                        {error}
                    </FormNotice>
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <Button type="submit">Enviar ao RH</Button>
                        <ButtonLink href={requestsHref} variant="outline" className="justify-center">
                            Cancelar
                        </ButtonLink>
                    </div>
                </form>
            ) : null}
        </div>
    );
}

function RequestFields({type, day}: {type: RequestType; day: string}) {
    if (type === "TIME_ADJUSTMENT") return <TimeAdjustmentFields initialDay={day}/>;
    if (type === "VACATION") {
        return (
            <>
                <div className="grid gap-5 sm:grid-cols-2">
                    <TextField label="Primeiro dia" type="date" name="inicio" required/>
                    <TextField label="Último dia" type="date" name="fim" required/>
                </div>
                <p className="-mt-2 text-small text-muted">Você tem 30 dias de férias para tirar. O RH confirma o período com seu gestor.</p>
                <TextAreaField label="Observação (opcional)" name="observacao"/>
            </>
        );
    }
    if (type === "LEAVE") {
        return (
            <>
                <div className="grid gap-5 sm:grid-cols-2">
                    <TextField label="A partir de" type="date" name="inicio" required/>
                    <TextField label="Quantos dias" type="number" name="dias" min={1} max={365} inputMode="numeric" required/>
                </div>
                <TextField label="Atestado (foto ou PDF)" type="file" name="atestado" accept="image/*,application/pdf" className="[&_input]:py-3 [&_input]:h-auto"/>
                <TextAreaField label="Observação (opcional)" name="observacao"/>
            </>
        );
    }
    return (
        <>
            <TextField label="Qual declaração" name="declaracao" placeholder="Ex.: declaração de vínculo e salário" required/>
            <TextAreaField label="Para que vai usar (opcional)" name="finalidade" placeholder="Ex.: financiamento imobiliário"/>
        </>
    );
}

/** O dia vem preenchido quando o pedido parte de um dia do espelho (`?dia=aaaa-mm-dd`). */
function TimeAdjustmentFields({initialDay}: {initialDay: string}) {
    const [day, setDay] = useState(initialDay);
    return (
        <>
            <div className="grid gap-5 sm:grid-cols-2">
                <TextField label="Dia" type="date" name="dia" value={day} onChange={(event) => setDay(event.target.value)} required/>
                <TextField label="Horário correto" type="time" name="horario" required/>
            </div>
            <TextAreaField label="Motivo" name="motivo" placeholder="Ex.: esqueci de registrar a saída" required/>
        </>
    );
}
