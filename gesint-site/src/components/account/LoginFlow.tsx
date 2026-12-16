"use client";

import Link from "next/link";
import {useState, type FormEvent} from "react";

import {type AccountTarget, accountHref} from "@/account/target";
import {accountAction, goAfterSignIn} from "@/components/account/account-actions";
import {AccountActions, AccountAvatar, AccountPanel, type AccountAudience, OrDivider} from "@/components/account/AccountPanel";
import {GoogleButton} from "@/components/account/GoogleButton";
import {FormNotice, TextField} from "@/components/forms";
import {emailError} from "@/lib/fields";
import {Button} from "@/components/ui";

type Person = {fullName: string; email: string};
type Step = "chooser" | "email" | "password";

/**
 * Entrar na conta Gesint, em etapas como nas contas do Google: primeiro o e-mail (ou o Google), depois a senha.
 * A etapa da senha aparece para qualquer e-mail: a tela não revela quais e-mails têm conta.
 * Com a conta já aberta no site e o login pedido por uma empresa, começa no "Continuar como".
 */
export function LoginFlow({
    target,
    audience,
    person,
    initialError,
}: {
    target: AccountTarget;
    audience: AccountAudience;
    person: Person | null;
    initialError: string | null;
}) {
    const [step, setStep] = useState<Step>(person ? "chooser" : "email");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(initialError);
    const [sending, setSending] = useState(false);

    function go(next: Step) {
        setError(null);
        setStep(next);
    }

    async function continueAs() {
        setSending(true);
        setError(null);
        const result = await accountAction("/continue", {}, target);
        if (!result.ok) {
            setSending(false);
            return setError(result.message);
        }
        goAfterSignIn(result.redirect);
    }

    async function useAnotherAccount() {
        setSending(true);
        await accountAction("/switch", {}, target);
        setSending(false);
        go("email");
    }

    function submitEmail(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (emailError(email, true)) return setError(null); // o próprio campo mostra o erro
        setPassword("");
        go("password");
    }

    async function submitPassword(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!password) return setError("Informe a senha.");
        setError(null);
        setSending(true);
        const result = await accountAction("/login", {email: email.trim(), password}, target);
        if (!result.ok) {
            setSending(false);
            setPassword("");
            return setError(result.message);
        }
        goAfterSignIn(result.redirect);
    }

    const notice = (
        <FormNotice show={Boolean(error)} role="alert">
            {error}
        </FormNotice>
    );

    if (step === "chooser" && person) {
        return (
            <AccountPanel stepKey="chooser" title="Escolha uma conta" audience={audience}>
                <button type="button" className="account-person" onClick={continueAs} disabled={sending}>
                    <AccountAvatar name={person.fullName} large/>
                    <span className="grid min-w-0">
                        <span className="truncate text-ui font-medium text-ink">{person.fullName}</span>
                        <span className="truncate text-small text-muted">{person.email}</span>
                    </span>
                    <span className="ml-auto shrink-0 text-small font-medium text-brand">{sending ? "Entrando…" : "Continuar"}</span>
                </button>
                {notice}
                <AccountActions>
                    <button type="button" className="account-text-btn" onClick={useAnotherAccount} disabled={sending}>
                        Usar outra conta
                    </button>
                </AccountActions>
            </AccountPanel>
        );
    }

    if (step === "password") {
        return (
            <AccountPanel
                stepKey="password"
                title="Digite sua senha"
                audience={audience}
                extra={
                    <button type="button" className="account-chip" onClick={() => go("email")} aria-label={`Trocar o e-mail ${email.trim()}`}>
                        <AccountAvatar name={email.trim()}/>
                        <span className="truncate">{email.trim()}</span>
                    </button>
                }
            >
                <form noValidate onSubmit={submitPassword} className="flex flex-1 flex-col gap-5">
                    {/* Campo oculto: o gerenciador de senhas associa a senha a este e-mail. */}
                    <input type="email" name="email" autoComplete="username" value={email.trim()} readOnly hidden/>
                    <TextField
                        label="Senha"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        maxLength={72}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoFocus
                        required
                    />
                    <Link href={accountHref("/account/recovery", target)} className="account-inline-link">
                        Esqueceu a senha?
                    </Link>
                    {notice}
                    <AccountActions>
                        <button type="button" className="account-text-btn" onClick={() => go("email")}>
                            Voltar
                        </button>
                        <Button type="submit" disabled={sending}>
                            {sending ? "Entrando…" : "Entrar"}
                        </Button>
                    </AccountActions>
                </form>
            </AccountPanel>
        );
    }

    return (
        <AccountPanel stepKey="email" title="Fazer login" lead="Use sua conta Gesint" audience={audience}>
            <form noValidate onSubmit={submitEmail} className="flex flex-1 flex-col gap-5">
                <TextField
                    label="E-mail"
                    name="email"
                    type="email"
                    autoComplete="username"
                    maxLength={200}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoFocus
                    required
                />
                <OrDivider/>
                <GoogleButton target={target}/>
                {notice}
                <AccountActions>
                    <Link href={accountHref("/account/signup", target)} className="account-text-btn">
                        Criar conta
                    </Link>
                    <Button type="submit">Avançar</Button>
                </AccountActions>
            </form>
        </AccountPanel>
    );
}
