"use client";

import Link from "next/link";
import {useEffect, useRef, useState, type FormEvent} from "react";

import {FormNotice, TextField} from "@/components/forms";
import {CodeField} from "@/components/job-board/CodeField";
import {ResendCodeButton} from "@/components/job-board/ResendCodeButton";
import {accountAction, accountHref, goAfterSignIn} from "@/components/job-board/account-actions";
import {Button} from "@/components/ui";

/** "Esqueci minha senha": código no e-mail, depois a nova senha. As outras sessões da conta são encerradas. */
export function PasswordResetForm({returnTo}: {returnTo: string}) {
    const [step, setStep] = useState<"email" | "code">("email");
    const [email, setEmail] = useState("");
    const [code, setCode] = useState("");
    const [password, setPassword] = useState("");
    const [sentAt, setSentAt] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const topRef = useRef<HTMLFormElement>(null);
    // Na troca de etapa, a tela volta para o topo do formulário (o texto do código fica à vista).
    useEffect(() => {
        if (step === "code") topRef.current?.scrollIntoView({block: "start", behavior: "smooth"});
    }, [step]);

    async function requestCode(event?: FormEvent<HTMLFormElement>) {
        event?.preventDefault();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError("Informe um e-mail válido.");
        setError(null);
        setSending(true);
        const result = await accountAction("/senha", {email: email.trim()});
        setSending(false);
        if (!result.ok) return setError(result.message);
        setCode("");
        setSentAt(Date.now());
        setStep("code");
    }

    async function submitPassword(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (code.length !== 6) return setError("O código tem 6 números.");
        if (password.length < 8 || !/\p{L}/u.test(password) || !/\d/.test(password)) {
            return setError("A senha precisa ter de 8 a 72 caracteres, com letras e números.");
        }
        setError(null);
        setSending(true);
        const result = await accountAction("/senha/nova", {email: email.trim(), code, password, voltar: returnTo});
        if (!result.ok) {
            setSending(false);
            return setError(result.message);
        }
        goAfterSignIn(result.redirect, returnTo);
    }

    if (step === "code") {
        return (
            <form noValidate onSubmit={submitPassword} ref={topRef} className="grid scroll-mt-28 gap-5">
                <p className="text-body text-muted">
                    Se houver uma conta com <strong className="font-medium text-ink">{email.trim()}</strong>, enviamos um código de 6
                    números para ele. O código vale por 10 minutos.
                </p>
                <CodeField value={code} onChange={setCode}/>
                <TextField
                    label="Nova senha"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    maxLength={72}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    hint={<span className="text-label text-muted">De 8 a 72 caracteres, com letras e números.</span>}
                />
                <FormNotice show={Boolean(error)} role="alert">
                    {error}
                </FormNotice>
                <Button type="submit" className="w-full" disabled={sending}>
                    {sending ? "Salvando…" : "Salvar nova senha e entrar"}
                </Button>
                <ResendCodeButton sentAt={sentAt} onResend={() => requestCode()}/>
            </form>
        );
    }

    return (
        <form noValidate onSubmit={requestCode} className="grid gap-5">
            <TextField label="E-mail da conta" name="email" type="email" autoComplete="email" maxLength={200} value={email} onChange={(event) => setEmail(event.target.value)} required/>
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            <Button type="submit" className="w-full" disabled={sending}>
                {sending ? "Enviando…" : "Enviar código"}
            </Button>
            <p className="text-ui text-muted">
                Lembrou?{" "}
                <Link href={accountHref("/vagas/entrar", returnTo)} className="font-medium text-brand hover:text-brand-hover">
                    Voltar para entrar
                </Link>
            </p>
        </form>
    );
}
