"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect, useState, type FormEvent} from "react";

import {Checkbox, FormNotice, TextField} from "@/components/forms";
import {CompanyChip, CompanyCodeStep, type FoundCompany} from "@/components/collaborator-portal/entry/CompanyCodeStep";
import {readRememberedCompanyCode, rememberCompanyCode} from "@/components/collaborator-portal/entry/entry-storage";
import {Button} from "@/components/ui";
import {portalData} from "@/collaborator-portal/data";
import {maskCpf, onlyDigits} from "@/lib/digits";
import {links} from "@/lib/links";

/**
 * Entrada do colaborador: código da empresa (lembrado no aparelho), depois CPF e PIN de 6 números.
 * Demonstração: qualquer CPF completo e PIN de 6 números entram. Na integração, chama o login do portal no backend.
 */
export function CollaboratorLoginForm() {
    const router = useRouter();
    const [company, setCompany] = useState<FoundCompany | null>(null);
    const [savedCode, setSavedCode] = useState("");
    const [cpf, setCpf] = useState("");
    const [pin, setPin] = useState("");
    const [remember, setRemember] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [forgotPin, setForgotPin] = useState(false);

    useEffect(() => {
        const code = readRememberedCompanyCode();
        const name = code ? portalData.companyByCode(code) : null;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- o aparelho só é lido depois de montar
        if (name) setCompany({code, name});
        else setSavedCode(code);
    }, []);

    function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (onlyDigits(cpf, 11).length !== 11) {
            setError("Informe o CPF completo.");
            return;
        }
        if (pin.length !== 6) {
            setError("O PIN tem 6 números.");
            return;
        }
        setError(null);
        rememberCompanyCode(remember && company ? company.code : null);
        router.push(links.collaboratorPortal);
    }

    if (!company) return <CompanyCodeStep key={savedCode} initialCode={savedCode} onFound={setCompany}/>;

    return (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
            <CompanyChip company={company} onChange={() => setCompany(null)}/>
            <TextField
                label="CPF"
                name="cpf"
                inputMode="numeric"
                autoComplete="username"
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(event) => setCpf(maskCpf(event.target.value))}
                required
            />
            <TextField
                label="PIN"
                type="password"
                name="pin"
                inputMode="numeric"
                autoComplete="current-password"
                placeholder="6 números"
                value={pin}
                onChange={(event) => setPin(onlyDigits(event.target.value, 6))}
                required
                hint={
                    <button type="button" onClick={() => setForgotPin(true)} className="cursor-pointer text-small text-brand hover:text-brand-hover">
                        Esqueci meu PIN
                    </button>
                }
            />
            <Checkbox label="Lembrar a empresa neste aparelho" checked={remember} onChange={(event) => setRemember(event.target.checked)}/>
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            <FormNotice show={forgotPin && !error} tone="success">
                Peça ao RH da sua empresa um novo PIN. Ele chega na hora e você troca no primeiro acesso.
            </FormNotice>
            <Button type="submit" className="w-full">
                Entrar
            </Button>
            <p className="text-ui text-muted">
                É a sua primeira vez?{" "}
                <Link href={links.collaboratorFirstAccess} className="font-medium text-brand hover:text-brand-hover">
                    Criar meu acesso
                </Link>
            </p>
        </form>
    );
}
