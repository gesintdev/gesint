"use client";

import Link from "next/link";
import {useEffect, useRef, useState, type FormEvent} from "react";

import {FormNotice, TextField} from "@/components/forms";
import {CodeField} from "@/components/job-board/CodeField";
import {ResendCodeButton} from "@/components/job-board/ResendCodeButton";
import {accountAction, accountHref, goAfterSignIn} from "@/components/job-board/account-actions";
import {Button} from "@/components/ui";

const PASSWORD_RULE = "De 8 a 72 caracteres, com letras e números.";

/**
 * Criar a conta Gesint por e-mail: nome, e-mail e senha; depois, o código de 6 números enviado ao e-mail. A conta
 * só existe depois do código: assim todo e-mail de conta é de quem o digitou.
 */
export function SignUpForm({returnTo}: {returnTo: string}) {
    const [step, setStep] = useState<"data" | "code">("data");
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [code, setCode] = useState("");
    const [sentAt, setSentAt] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const topRef = useRef<HTMLFormElement>(null);
    // Na troca de etapa, a tela volta para o topo do formulário (o texto do código fica à vista).
    useEffect(() => {
        if (step === "code") topRef.current?.scrollIntoView({block: "start", behavior: "smooth"});
    }, [step]);

    async function submitData(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (fullName.trim().split(/\s+/).length < 2) return setError("Informe seu nome completo.");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError("Informe um e-mail válido.");
        if (password.length < 8 || !/\p{L}/u.test(password) || !/\d/.test(password)) return setError(`Senha: ${PASSWORD_RULE.toLowerCase()}`);
        setError(null);
        setSending(true);
        const result = await accountAction("/cadastro", {fullName: fullName.trim(), email: email.trim(), password});
        setSending(false);
        if (!result.ok) return setError(result.message);
        setSentAt(Date.now());
        setNotice(null);
        setStep("code");
    }

    async function submitCode(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (code.length !== 6) return setError("O código tem 6 números.");
        setError(null);
        setSending(true);
        const result = await accountAction("/cadastro/confirmar", {email: email.trim(), code, voltar: returnTo});
        if (!result.ok) {
            setSending(false);
            setError(result.message);
            return;
        }
        goAfterSignIn(result.redirect, returnTo);
    }

    async function resend() {
        const result = await accountAction("/cadastro/reenviar", {email: email.trim()});
        if (!result.ok) {
            setError(result.message);
            return;
        }
        setError(null);
        setCode("");
        setSentAt(Date.now());
        setNotice("Enviamos um novo código. O anterior deixou de valer.");
    }

    if (step === "code") {
        return (
            <form noValidate onSubmit={submitCode} ref={topRef} className="grid scroll-mt-28 gap-5">
                <p className="text-body text-muted">
                    Enviamos um código de 6 números para <strong className="font-medium text-ink">{email.trim()}</strong>. Ele vale por
                    10 minutos. Não chegou? Confira o spam.
                </p>
                <CodeField value={code} onChange={setCode}/>
                <FormNotice show={Boolean(error)} role="alert">
                    {error}
                </FormNotice>
                <FormNotice show={Boolean(notice) && !error} tone="success">
                    {notice}
                </FormNotice>
                <Button type="submit" className="w-full" disabled={sending}>
                    {sending ? "Confirmando…" : "Confirmar e criar conta"}
                </Button>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <ResendCodeButton sentAt={sentAt} onResend={resend}/>
                    <button
                        type="button"
                        onClick={() => {
                            setStep("data");
                            setCode("");
                            setError(null);
                        }}
                        className="cursor-pointer text-small text-muted hover:text-ink"
                    >
                        Corrigir os dados
                    </button>
                </div>
            </form>
        );
    }

    return (
        <form noValidate onSubmit={submitData} className="grid gap-5">
            <TextField label="Nome completo" name="fullName" autoComplete="name" maxLength={200} value={fullName} onChange={(event) => setFullName(event.target.value)} required/>
            <TextField label="E-mail" name="email" type="email" autoComplete="email" maxLength={200} value={email} onChange={(event) => setEmail(event.target.value)} required/>
            <TextField
                label="Senha"
                name="password"
                type="password"
                autoComplete="new-password"
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                hint={<span className="text-label text-muted">{PASSWORD_RULE}</span>}
            />
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            <Button type="submit" className="w-full" disabled={sending}>
                {sending ? "Enviando código…" : "Criar conta"}
            </Button>
            <p className="text-ui text-muted">
                Já tem conta?{" "}
                <Link href={accountHref("/vagas/entrar", returnTo)} className="font-medium text-brand hover:text-brand-hover">
                    Entrar
                </Link>
            </p>
        </form>
    );
}
