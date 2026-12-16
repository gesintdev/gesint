"use client";

import { type FormEvent, type ReactNode, useEffect, useState } from "react";

import { candidatePortalService } from "@/modules/careers/portal/services/candidate-portal.service";
import { Button } from "@/shared/components/ui/Button";
import { InputPassword, InputString } from "@/shared/components/ui/input/index";
import { ExceptionCapture } from "@/shared/exceptions";

export type CandidateAccountMode = "login" | "signup" | "reset";

type CandidateAccountFormProps = {
    /** Nome da empresa, nos textos ("criar sua conta na ..."). */
    organization: string;
    initialMode?: CandidateAccountMode;
    /** Chamado depois que a sessão do candidato foi gravada. */
    onSignedIn?: () => void;
};

const RESEND_COOLDOWN_SECONDS = 60;
const PASSWORD_HINT = "De 8 a 72 caracteres, com pelo menos uma letra e um número.";

/**
 * Conta do candidato na própria página de carreiras da empresa: entrar, criar a conta (com código no e-mail)
 * e criar nova senha. A conta é a mesma do Portal de Vagas; o candidato não sai desta página.
 */
export function CandidateAccountForm({ organization, initialMode = "login", onSignedIn }: CandidateAccountFormProps) {
    const [mode, setMode] = useState<CandidateAccountMode>(initialMode);
    const [email, setEmail] = useState("");

    if (mode === "signup") {
        return (
            <SignUp
                organization={organization}
                email={email}
                onEmailChange={setEmail}
                onSignedIn={onSignedIn}
                onBack={() => setMode("login")}
            />
        );
    }
    if (mode === "reset") {
        return (
            <PasswordReset
                email={email}
                onEmailChange={setEmail}
                onSignedIn={onSignedIn}
                onBack={() => setMode("login")}
            />
        );
    }
    return (
        <SignIn
            organization={organization}
            email={email}
            onEmailChange={setEmail}
            onSignedIn={onSignedIn}
            onSignUp={() => setMode("signup")}
            onReset={() => setMode("reset")}
        />
    );
}

type StepProps = {
    email: string;
    onEmailChange: (value: string) => void;
    onSignedIn?: () => void;
};

function SignIn({
    organization,
    email,
    onEmailChange,
    onSignedIn,
    onSignUp,
    onReset,
}: StepProps & { organization: string; onSignUp: () => void; onReset: () => void }) {
    const [password, setPassword] = useState("");
    const { error, busy, run } = useSubmit();

    const submit = (event: FormEvent) => {
        event.preventDefault();
        void run(async () => {
            await candidatePortalService.login({ email: email.trim(), password });
            onSignedIn?.();
        }, "E-mail ou senha incorretos.");
    };

    return (
        <form noValidate onSubmit={submit} className="grid gap-4">
            <InputString
                label="E-mail"
                type="email"
                required
                value={email}
                onValueChange={onEmailChange}
                autoComplete="email"
            />
            <InputPassword
                label="Senha"
                required
                value={password}
                onValueChange={setPassword}
                autoComplete="current-password"
            />
            <FormError message={error} />
            <Button type="submit" className="w-full" loading={busy}>
                Entrar
            </Button>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <LinkButton onClick={onReset}>Esqueci minha senha</LinkButton>
                <span className="text-base-content/60">
                    Ainda não tem conta? <LinkButton onClick={onSignUp}>Criar conta</LinkButton>
                </span>
            </div>
            <AccountNote organization={organization} />
        </form>
    );
}

function SignUp({
    organization,
    email,
    onEmailChange,
    onSignedIn,
    onBack,
}: StepProps & { organization: string; onBack: () => void }) {
    const [step, setStep] = useState<"data" | "code">("data");
    const [fullName, setFullName] = useState("");
    const [password, setPassword] = useState("");
    const [code, setCode] = useState("");
    const { error, busy, run, clearError } = useSubmit();

    const sendCode = (event: FormEvent) => {
        event.preventDefault();
        void run(async () => {
            await candidatePortalService.startSignup({ fullName: fullName.trim(), email: email.trim(), password });
            setCode("");
            setStep("code");
        }, "Não foi possível criar a conta agora. Tente de novo.");
    };

    const confirm = (event: FormEvent) => {
        event.preventDefault();
        void run(async () => {
            await candidatePortalService.confirmSignup(email.trim(), code);
            onSignedIn?.();
        }, "Não foi possível confirmar o código. Tente de novo.");
    };

    if (step === "code") {
        return (
            <form noValidate onSubmit={confirm} className="grid gap-4">
                <CodeSentNotice email={email} />
                <CodeInput value={code} onChange={setCode} />
                <FormError message={error} />
                <Button type="submit" className="w-full" loading={busy}>
                    Confirmar e criar conta
                </Button>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <ResendCode onResend={() => candidatePortalService.resendSignupCode(email.trim())} />
                    <LinkButton
                        onClick={() => {
                            clearError();
                            setStep("data");
                        }}
                    >
                        Corrigir os dados
                    </LinkButton>
                </div>
            </form>
        );
    }

    return (
        <form noValidate onSubmit={sendCode} className="grid gap-4">
            <InputString
                label="Nome completo"
                required
                value={fullName}
                onValueChange={setFullName}
                autoComplete="name"
                maxLength={200}
            />
            <InputString
                label="E-mail"
                type="email"
                required
                value={email}
                onValueChange={onEmailChange}
                autoComplete="email"
                maxLength={200}
            />
            <InputPassword
                label="Senha"
                required
                hint={PASSWORD_HINT}
                value={password}
                onValueChange={setPassword}
                autoComplete="new-password"
            />
            <FormError message={error} />
            <Button type="submit" className="w-full" loading={busy}>
                Criar conta
            </Button>
            <p className="text-sm text-base-content/60">
                Já tem conta? <LinkButton onClick={onBack}>Entrar</LinkButton>
            </p>
            <AccountNote organization={organization} />
        </form>
    );
}

function PasswordReset({ email, onEmailChange, onSignedIn, onBack }: StepProps & { onBack: () => void }) {
    const [step, setStep] = useState<"email" | "code">("email");
    const [code, setCode] = useState("");
    const [password, setPassword] = useState("");
    const { error, busy, run } = useSubmit();

    const sendCode = (event: FormEvent) => {
        event.preventDefault();
        void run(async () => {
            await candidatePortalService.forgotPassword(email.trim());
            setStep("code");
        }, "Não foi possível enviar o código agora. Tente de novo.");
    };

    const save = (event: FormEvent) => {
        event.preventDefault();
        void run(async () => {
            await candidatePortalService.resetPassword(email.trim(), code, password);
            onSignedIn?.();
        }, "Não foi possível criar a nova senha. Tente de novo.");
    };

    if (step === "code") {
        return (
            <form noValidate onSubmit={save} className="grid gap-4">
                <CodeSentNotice email={email} reset />
                <CodeInput value={code} onChange={setCode} />
                <InputPassword
                    label="Nova senha"
                    required
                    hint={PASSWORD_HINT}
                    value={password}
                    onValueChange={setPassword}
                    autoComplete="new-password"
                />
                <FormError message={error} />
                <Button type="submit" className="w-full" loading={busy}>
                    Salvar nova senha e entrar
                </Button>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <ResendCode onResend={() => candidatePortalService.forgotPassword(email.trim())} />
                    <LinkButton onClick={onBack}>Voltar para entrar</LinkButton>
                </div>
            </form>
        );
    }

    return (
        <form noValidate onSubmit={sendCode} className="grid gap-4">
            <p className="text-sm text-base-content/65">
                Enviamos um código para o e-mail da conta. Com ele você cria uma nova senha. Quem entrou pelo Google
                também pode criar uma senha por aqui.
            </p>
            <InputString
                label="E-mail da conta"
                type="email"
                required
                value={email}
                onValueChange={onEmailChange}
                autoComplete="email"
            />
            <FormError message={error} />
            <Button type="submit" className="w-full" loading={busy}>
                Enviar código
            </Button>
            <p className="text-sm text-base-content/60">
                Lembrou? <LinkButton onClick={onBack}>Voltar para entrar</LinkButton>
            </p>
        </form>
    );
}

function CodeSentNotice({ email, reset = false }: { email: string; reset?: boolean }) {
    return (
        <p className="text-sm text-base-content/65">
            {reset ? "Se houver uma conta com " : "Enviamos um código de 6 números para "}
            <strong className="font-semibold text-base-content">{email.trim()}</strong>
            {reset ? ", enviamos um código de 6 números para ela." : "."} Ele vale por 10 minutos. Não chegou? Confira o
            spam.
        </p>
    );
}

function CodeInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    return (
        <InputString
            label="Código de confirmação"
            required
            placeholder="6 números"
            value={value}
            onValueChange={(next) => onChange(next.replace(/\D/g, "").slice(0, 6))}
            autoComplete="one-time-code"
            maxLength={7}
        />
    );
}

function ResendCode({ onResend }: { onResend: () => Promise<void> }) {
    const [seconds, setSeconds] = useState(RESEND_COOLDOWN_SECONDS);
    const [message, setMessage] = useState<string | null>(null);

    useEffect(() => {
        if (seconds <= 0) return;
        const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
        return () => window.clearTimeout(timer);
    }, [seconds]);

    if (seconds > 0) {
        return <span className="text-base-content/50">Reenviar código em {seconds}s</span>;
    }
    return (
        <span className="flex items-center gap-2">
            <LinkButton
                onClick={() => {
                    setMessage(null);
                    void onResend()
                        .then(() => setMessage("Código reenviado."))
                        .catch((err: unknown) =>
                            setMessage(ExceptionCapture.displayMessage(err, "Não foi possível reenviar agora.")),
                        )
                        .finally(() => setSeconds(RESEND_COOLDOWN_SECONDS));
                }}
            >
                Reenviar código
            </LinkButton>
            {message ? <span className="text-base-content/55">{message}</span> : null}
        </span>
    );
}

/** Transparência (LGPD): de quem é a conta e o que fica guardado. */
function AccountNote({ organization }: { organization: string }) {
    return (
        <p className="border-t border-base-content/10 pt-3 text-xs leading-relaxed text-base-content/50">
            {organization} recruta com a plataforma Gesint: sua conta de candidato vale também em outras empresas que
            usam o Gesint. Guardamos seu nome, seu e-mail e a senha cifrada; os dados de cada candidatura ficam com a
            empresa da vaga.
        </p>
    );
}

function FormError({ message }: { message: string | null }) {
    if (!message) return null;
    return (
        <p role="alert" className="text-sm text-error">
            {message}
        </p>
    );
}

function LinkButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
    return (
        <button type="button" onClick={onClick} className="font-semibold text-primary hover:underline">
            {children}
        </button>
    );
}

function useSubmit() {
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const run = async (action: () => Promise<void>, fallback: string) => {
        setError(null);
        setBusy(true);
        try {
            await action();
        } catch (err) {
            setError(ExceptionCapture.displayMessage(err, fallback));
        } finally {
            setBusy(false);
        }
    };

    return { error, busy, run, clearError: () => setError(null) };
}
