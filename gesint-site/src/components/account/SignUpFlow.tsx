"use client";

import Link from "next/link";
import {useState, type FormEvent} from "react";

import {type AccountTarget, accountHref} from "@/account/target";
import {accountAction, goAfterSignIn, PASSWORD_RULE, weakPassword} from "@/components/account/account-actions";
import {AccountActions, AccountPanel, type AccountAudience, OrDivider} from "@/components/account/AccountPanel";
import {CodeField} from "@/components/account/CodeField";
import {GoogleButton} from "@/components/account/GoogleButton";
import {ResendCodeButton} from "@/components/account/ResendCodeButton";
import {FormNotice, TextField} from "@/components/forms";
import {emailError} from "@/lib/fields";
import {Button} from "@/components/ui";

/**
 * Criar a conta Gesint: nome, e-mail e senha; depois, o código de 6 números enviado ao e-mail. A conta só existe
 * depois do código: assim todo e-mail de conta é de quem o digitou. Ou, num clique, pelo Google.
 */
export function SignUpFlow({target, audience}: {target: AccountTarget; audience: AccountAudience}) {
    const [step, setStep] = useState<"data" | "code">("data");
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [code, setCode] = useState("");
    const [sentAt, setSentAt] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [sending, setSending] = useState(false);

    async function submitData(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (fullName.trim().split(/\s+/).length < 2) return setError("Informe seu nome completo.");
        if (emailError(email, true)) return setError(null); // o próprio campo mostra o erro
        if (weakPassword(password)) return setError(`Senha: ${PASSWORD_RULE.toLowerCase()}`);
        setError(null);
        setSending(true);
        const result = await accountAction("/signup", {fullName: fullName.trim(), email: email.trim(), password}, target);
        setSending(false);
        if (!result.ok) return setError(result.message);
        setCode("");
        setSentAt(Date.now());
        setNotice(null);
        setStep("code");
    }

    async function submitCode(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (code.length !== 6) return setError("O código tem 6 números.");
        setError(null);
        setSending(true);
        const result = await accountAction("/signup/confirm", {email: email.trim(), code}, target);
        if (!result.ok) {
            setSending(false);
            return setError(result.message);
        }
        goAfterSignIn(result.redirect);
    }

    async function resend() {
        const result = await accountAction("/signup/resend", {email: email.trim()}, target);
        if (!result.ok) return setError(result.message);
        setError(null);
        setCode("");
        setSentAt(Date.now());
        setNotice("Enviamos um novo código. O anterior deixou de valer.");
    }

    if (step === "code") {
        return (
            <AccountPanel
                stepKey="code"
                title="Confirme seu e-mail"
                lead={
                    <>
                        Enviamos um código de 6 números para <strong className="font-medium text-ink">{email.trim()}</strong>. Ele
                        vale por 10 minutos. Não chegou? Confira o spam.
                    </>
                }
            >
                <form noValidate onSubmit={submitCode} className="flex flex-1 flex-col gap-5">
                    <CodeField value={code} onChange={setCode}/>
                    <ResendCodeButton sentAt={sentAt} onResend={resend}/>
                    <FormNotice show={Boolean(error)} role="alert">
                        {error}
                    </FormNotice>
                    <FormNotice show={Boolean(notice) && !error} tone="success">
                        {notice}
                    </FormNotice>
                    <AccountActions>
                        <button
                            type="button"
                            className="account-text-btn"
                            onClick={() => {
                                setStep("data");
                                setError(null);
                            }}
                        >
                            Corrigir os dados
                        </button>
                        <Button type="submit" disabled={sending}>
                            {sending ? "Confirmando…" : "Criar conta"}
                        </Button>
                    </AccountActions>
                </form>
            </AccountPanel>
        );
    }

    return (
        <AccountPanel
            stepKey="data"
            title="Criar uma conta Gesint"
            lead="Uma conta só para se candidatar e acompanhar suas candidaturas em todas as empresas que usam o Gesint."
            audience={audience}
        >
            <form noValidate onSubmit={submitData} className="flex flex-1 flex-col gap-5">
                <GoogleButton target={target} label="Criar conta com Google"/>
                <OrDivider/>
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
                <AccountActions>
                    <Link href={accountHref("/account/login", target)} className="account-text-btn">
                        Já tenho conta
                    </Link>
                    <Button type="submit" disabled={sending}>
                        {sending ? "Enviando código…" : "Avançar"}
                    </Button>
                </AccountActions>
            </form>
        </AccountPanel>
    );
}
