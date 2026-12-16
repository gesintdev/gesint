"use client";

import Link from "next/link";
import {useState, type FormEvent} from "react";

import {type AccountTarget, accountHref} from "@/account/target";
import {accountAction, goAfterSignIn, PASSWORD_RULE, weakPassword} from "@/components/account/account-actions";
import {AccountActions, AccountPanel, type AccountAudience} from "@/components/account/AccountPanel";
import {CodeField} from "@/components/account/CodeField";
import {ResendCodeButton} from "@/components/account/ResendCodeButton";
import {FormNotice, TextField} from "@/components/forms";
import {emailError} from "@/lib/fields";
import {Button} from "@/components/ui";

/**
 * Recuperar a conta: código no e-mail, depois a nova senha (também cria a senha de quem só entrava pelo Google).
 * A resposta é a mesma exista ou não a conta. Ao salvar, as outras sessões da conta são encerradas.
 */
export function RecoveryFlow({target, audience}: {target: AccountTarget; audience: AccountAudience}) {
    const [step, setStep] = useState<"email" | "code">("email");
    const [email, setEmail] = useState("");
    const [code, setCode] = useState("");
    const [password, setPassword] = useState("");
    const [sentAt, setSentAt] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [sending, setSending] = useState(false);

    async function requestCode(event?: FormEvent<HTMLFormElement>) {
        event?.preventDefault();
        if (emailError(email, true)) return setError(null); // o próprio campo mostra o erro
        setError(null);
        setSending(true);
        const result = await accountAction("/recovery", {email: email.trim()}, target);
        setSending(false);
        if (!result.ok) return setError(result.message);
        setCode("");
        setSentAt(Date.now());
        setStep("code");
    }

    async function submitPassword(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (code.length !== 6) return setError("O código tem 6 números.");
        if (weakPassword(password)) return setError(`A nova senha precisa ter ${PASSWORD_RULE.toLowerCase()}`);
        setError(null);
        setSending(true);
        const result = await accountAction("/recovery/reset", {email: email.trim(), code, password}, target);
        if (!result.ok) {
            setSending(false);
            return setError(result.message);
        }
        goAfterSignIn(result.redirect);
    }

    if (step === "code") {
        return (
            <AccountPanel
                stepKey="code"
                title="Crie uma nova senha"
                lead={
                    <>
                        Se houver uma conta com <strong className="font-medium text-ink">{email.trim()}</strong>, enviamos um código
                        de 6 números para ele. O código vale por 10 minutos.
                    </>
                }
            >
                <form noValidate onSubmit={submitPassword} className="flex flex-1 flex-col gap-5">
                    {/* Campo oculto: o gerenciador de senhas guarda a nova senha para este e-mail. */}
                    <input type="email" name="email" autoComplete="username" value={email.trim()} readOnly hidden/>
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
                        hint={<span className="text-label text-muted">{PASSWORD_RULE}</span>}
                    />
                    <ResendCodeButton sentAt={sentAt} onResend={() => requestCode()}/>
                    <FormNotice show={Boolean(error)} role="alert">
                        {error}
                    </FormNotice>
                    <AccountActions>
                        <button type="button" className="account-text-btn" onClick={() => setStep("email")}>
                            Trocar o e-mail
                        </button>
                        <Button type="submit" disabled={sending}>
                            {sending ? "Salvando…" : "Salvar e entrar"}
                        </Button>
                    </AccountActions>
                </form>
            </AccountPanel>
        );
    }

    return (
        <AccountPanel
            stepKey="email"
            title="Recuperar a conta"
            lead="Informe o e-mail da sua conta Gesint. Enviamos um código para criar uma nova senha."
            audience={audience}
        >
            <form noValidate onSubmit={requestCode} className="flex flex-1 flex-col gap-5">
                <TextField
                    label="E-mail da conta"
                    name="email"
                    type="email"
                    autoComplete="username"
                    maxLength={200}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoFocus
                    required
                />
                <FormNotice show={Boolean(error)} role="alert">
                    {error}
                </FormNotice>
                <AccountActions>
                    <Link href={accountHref("/account/login", target)} className="account-text-btn">
                        Voltar para entrar
                    </Link>
                    <Button type="submit" disabled={sending}>
                        {sending ? "Enviando…" : "Enviar código"}
                    </Button>
                </AccountActions>
            </form>
        </AccountPanel>
    );
}
