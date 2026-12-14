"use client";

import {useRouter} from "next/navigation";
import {useState, type FormEvent} from "react";

import {FormNotice, TextField} from "@/components/forms";
import {CompanyChip, CompanyCodeStep, type FoundCompany} from "@/components/collaborator-portal/entry/CompanyCodeStep";
import {rememberCompanyCode} from "@/components/collaborator-portal/entry/entry-storage";
import {Button} from "@/components/ui";
import {portalAction} from "@/collaborator-portal/api";
import {onlyDigits} from "@/lib/digits";
import {links} from "@/lib/links";

type Step = "identify" | "pin";

/**
 * Primeiro acesso: empresa, código do colaborador e data de nascimento confirmam quem é; depois a pessoa cria o PIN.
 * O backend confere os dados só no envio final (com o PIN), para não revelar se o código existe; ao criar, já entra no portal.
 */
export function FirstAccessForm() {
    const router = useRouter();
    const [sending, setSending] = useState(false);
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

    async function onCreatePin(event: FormEvent<HTMLFormElement>) {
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
        if (!company) return;
        setError(null);
        setSending(true);
        const result = await portalAction("/primeiro-acesso", {body: {companyCode: company.code, collaboratorCode, birthDate, pin}}, false);
        setSending(false);
        if (!result.ok) {
            setError(result.message);
            // Código ou data errados: volta para a identificação; regra do PIN: fica aqui para escolher outro.
            if (result.status === 401 || result.status === 409) setStep("identify");
            return;
        }
        rememberCompanyCode(company.code);
        router.replace(links.collaboratorPortal);
        router.refresh();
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
                <Button type="submit" className="w-full" disabled={sending}>
                    {sending ? "Criando…" : "Criar acesso e entrar"}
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
