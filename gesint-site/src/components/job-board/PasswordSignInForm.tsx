"use client";

import Link from "next/link";
import {useState, type FormEvent} from "react";

import {FormNotice, TextField} from "@/components/forms";
import {accountAction, accountHref, goAfterSignIn} from "@/components/job-board/account-actions";
import {Button} from "@/components/ui";

/** Entrar com e-mail e senha da conta Gesint. */
export function PasswordSignInForm({returnTo}: {returnTo: string}) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [sending, setSending] = useState(false);

    async function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!email.trim() || !password) {
            setError("Informe o e-mail e a senha.");
            return;
        }
        setError(null);
        setSending(true);
        const result = await accountAction("/entrar", {email: email.trim(), password, voltar: returnTo});
        if (!result.ok) {
            setSending(false);
            setError(result.message);
            setPassword("");
            return;
        }
        goAfterSignIn(result.redirect, returnTo);
    }

    return (
        <form noValidate onSubmit={onSubmit} className="grid gap-5">
            <TextField label="E-mail" name="email" type="email" autoComplete="email" maxLength={200} value={email} onChange={(event) => setEmail(event.target.value)} required/>
            <TextField
                label="Senha"
                name="password"
                type="password"
                autoComplete="current-password"
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                hint={
                    <Link href={accountHref("/vagas/senha", returnTo)} className="text-small text-brand hover:text-brand-hover">
                        Esqueci minha senha
                    </Link>
                }
            />
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            <Button type="submit" className="w-full" disabled={sending}>
                {sending ? "Entrando…" : "Entrar"}
            </Button>
            <p className="text-ui text-muted">
                Ainda não tem conta?{" "}
                <Link href={accountHref("/vagas/cadastrar", returnTo)} className="font-medium text-brand hover:text-brand-hover">
                    Criar conta
                </Link>
            </p>
        </form>
    );
}
