"use client";

import {useState, type FormEvent} from "react";

import {FormNotice, TextField} from "@/components/forms";
import {CompanyChip, CompanyCodeStep, type FoundCompany} from "@/components/collaborator-portal/entry/CompanyCodeStep";
import {rememberCompanyCode} from "@/components/collaborator-portal/entry/entry-storage";
import {Button, ButtonLink} from "@/components/ui";
import {onlyDigits} from "@/lib/digits";
import {links} from "@/lib/links";

type Step = "identify" | "pin" | "done";

/**
 * Primeiro acesso: empresa, código do colaborador e data de nascimento confirmam quem é; depois a pessoa cria o PIN.
 * Demonstração: qualquer código de 9 números e data passam. Na integração, chama o primeiro acesso do portal no backend.
 */
export function FirstAccessForm() {
    const [company, setCompany] = useState<FoundCompany | null>(null);
    const [step, setStep] = useState<Step>("identify");
    const [collaboratorCode, setCollaboratorCode] = useState("");
    const [birthDate, setBirthDate] = useState("");
    const [pin, setPin] = useState("");
    const [pinAgain, setPinAgain] = useState("");
    const [error, setError] = useState<string | null>(null);

    if (!company) return <CompanyCodeStep onFound={setCompany}/>;

    function onIdentify(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (collaboratorCode.length !== 9 || !birthDate) {
            setError("Preencha o seu código de colaborador (9 números) e a data de nascimento.");
            return;
        }
        setError(null);
        setStep("pin");
    }

    function onCreatePin(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pin.length !== 6) {
            setError("O PIN tem 6 números.");
            return;
        }
        if (/^(\d)\1{5}$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) {
            setError("Escolha um PIN menos óbvio: sem números repetidos ou em sequência.");
            return;
        }
        if (pin !== pinAgain) {
            setError("Os dois PINs não são iguais.");
            return;
        }
        setError(null);
        rememberCompanyCode(company?.code ?? null);
        setStep("done");
    }

    if (step === "done") {
        return (
            <div className="flex flex-col gap-5">
                <p className="cp-callout cp-callout--success">Pronto! Seu acesso foi criado. Entre com o seu CPF e o PIN que você escolheu.</p>
                <ButtonLink href={links.collaboratorLogin} className="w-full justify-center">
                    Entrar no portal
                </ButtonLink>
            </div>
        );
    }

    const notice = (
        <FormNotice show={Boolean(error)} role="alert">
            {error}
        </FormNotice>
    );

    if (step === "pin") {
        return (
            <form noValidate onSubmit={onCreatePin} className="flex flex-col gap-5">
                <CompanyChip company={company} onChange={() => setCompany(null)}/>
                <TextField
                    label="Crie um PIN"
                    type="password"
                    name="novo-pin"
                    inputMode="numeric"
                    autoComplete="new-password"
                    placeholder="6 números"
                    value={pin}
                    onChange={(event) => setPin(onlyDigits(event.target.value, 6))}
                    required
                />
                <TextField
                    label="Repita o PIN"
                    type="password"
                    name="confirmar-pin"
                    inputMode="numeric"
                    autoComplete="new-password"
                    placeholder="6 números"
                    value={pinAgain}
                    onChange={(event) => setPinAgain(onlyDigits(event.target.value, 6))}
                    required
                />
                <p className="-mt-2 text-small text-muted">É com ele que você entra e registra o ponto. Não compartilhe.</p>
                {notice}
                <Button type="submit" className="w-full">
                    Criar acesso
                </Button>
            </form>
        );
    }

    return (
        <form noValidate onSubmit={onIdentify} className="flex flex-col gap-5">
            <CompanyChip company={company} onChange={() => setCompany(null)}/>
            <TextField
                label="Código do colaborador"
                name="codigo-colaborador"
                inputMode="numeric"
                autoComplete="off"
                placeholder="9 números"
                value={collaboratorCode}
                onChange={(event) => setCollaboratorCode(onlyDigits(event.target.value, 9))}
                required
            />
            <TextField
                label="Data de nascimento"
                type="date"
                name="nascimento"
                autoComplete="bday"
                value={birthDate}
                onChange={(event) => setBirthDate(event.target.value)}
                required
            />
            <p className="-mt-2 text-small text-muted">O código do colaborador vem no comunicado de acesso que o RH entregou.</p>
            {notice}
            <Button type="submit" className="w-full">
                Continuar
            </Button>
        </form>
    );
}
