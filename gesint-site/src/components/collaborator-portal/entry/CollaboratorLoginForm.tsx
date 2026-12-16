"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect, useState, type FormEvent} from "react";

import {Checkbox, FormNotice, TextField} from "@/components/forms";
import {CompanyChip, CompanyCodeStep, findCompany, type FoundCompany} from "@/components/collaborator-portal/entry/CompanyCodeStep";
import {readRememberedCompanyCode, rememberCompanyCode} from "@/components/collaborator-portal/entry/entry-storage";
import {Button} from "@/components/ui";
import {portalAction} from "@/collaborator-portal/api";
import {maskCpf, onlyDigits} from "@/lib/digits";
import {links} from "@/lib/links";

/**
 * Entrada do colaborador: código da empresa (lembrado no aparelho), depois CPF e PIN de 6 números.
 * O login acontece no backend; a sessão fica em cookies httpOnly do site, separados da Área do cliente.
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
    const [sending, setSending] = useState(false);

    useEffect(() => {
        const code = readRememberedCompanyCode();
        if (!code) return;
        let active = true;
        findCompany(code).then(({company: found}) => {
            if (!active) return;
            if (found) setCompany(found);
            else setSavedCode(code);
        });
        return () => {
            active = false;
        };
    }, []);

    async function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (onlyDigits(cpf, 11).length !== 11) {
            setError("Informe o CPF completo.");
            return;
        }
        if (pin.length !== 6) {
            setError("O PIN tem 6 números.");
            return;
        }
        if (!company) return;
        setError(null);
        setSending(true);
        const result = await portalAction("/entrar", {body: {companyCode: company.code, cpf: onlyDigits(cpf, 11), pin}}, false);
        setSending(false);
        if (!result.ok) {
            setError(result.message);
            setPin("");
            return;
        }
        rememberCompanyCode(remember ? company.code : null);
        router.replace(links.collaboratorPortal);
        router.refresh();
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
                Peça ao RH da sua empresa para redefinir o seu acesso. Depois, faça o primeiro acesso de novo e crie outro PIN.
            </FormNotice>
            <Button type="submit" className="w-full" disabled={sending}>
                {sending ? "Entrando…" : "Entrar"}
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
