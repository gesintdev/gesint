"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";

import { publicAuthService } from "@/modules/root/services/public-auth.service";
import { LoginHeading } from "@/shared/components/auth/LoginShell";
import { Button } from "@/shared/components/ui/Button";
import { FormInput } from "@/shared/components/ui/FormInput";
import { InputCode, InputPassword } from "@/shared/components/ui/input/index";
import { AppException, ExceptionCapture } from "@/shared/exceptions";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Erros que pedem outro código: voltam para o passo do código com a mensagem. */
const CODE_ERRORS = new Set(["AUTH_INVALID_ACCESS_TOKEN", "AUTH_ACCESS_CODE_ATTEMPTS"]);

type Step = "email" | "code" | "password";

export type PasswordCodeFlowProps = {
    /**
     * `forgot`: "Esqueci minha senha" — o e-mail dispara o envio do código.
     * `setup`: primeiro acesso / acesso redefinido — o código já chegou por e-mail (link traz `?email=`).
     */
    mode: "forgot" | "setup";
};

function errorMessage(error: unknown, fallback: string): string {
    return error instanceof AppException ? error.displayMessage || fallback : fallback;
}

/**
 * Nova senha por código de 6 números enviado ao e-mail: e-mail → código → senha.
 * O código só vale junto com o e-mail; o backend conta as tentativas e expira o código.
 */
export function PasswordCodeFlow({ mode }: PasswordCodeFlowProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const emailFromLink = searchParams.get("email")?.trim() ?? "";

    const [step, setStep] = useState<Step>(mode === "setup" && emailFromLink ? "code" : "email");
    const [email, setEmail] = useState(emailFromLink);
    const [code, setCode] = useState("");
    const [codeError, setCodeError] = useState<string | null>(null);
    const [firstAccess, setFirstAccess] = useState(false);
    const [password, setPassword] = useState("");
    const [passwordConfirmation, setPasswordConfirmation] = useState("");
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const [resendIn, setResendIn] = useState(0);

    useEffect(() => {
        if (resendIn <= 0) return;
        const timer = window.setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
        return () => window.clearTimeout(timer);
    }, [resendIn]);

    async function sendCode(address: string): Promise<boolean> {
        try {
            await publicAuthService.forgotPassword(address);
            setResendIn(RESEND_SECONDS);
            return true;
        } catch (error) {
            ExceptionCapture.handle(error, { fallbackMessage: "Não foi possível enviar o código." });
            return false;
        }
    }

    async function handleEmailSubmit(event: FormEvent) {
        event.preventDefault();
        const address = email.trim();
        if (!EMAIL_PATTERN.test(address)) {
            toast.error("Informe um e-mail válido.");
            return;
        }
        setEmail(address);
        setCode("");
        setCodeError(null);
        if (mode === "setup") {
            // Primeiro acesso: o código já foi enviado no convite; "Reenviar código" pede outro.
            setStep("code");
            return;
        }
        setLoading(true);
        const sent = await sendCode(address);
        setLoading(false);
        if (sent) setStep("code");
    }

    async function verifyCode(candidate: string) {
        if (candidate.length !== CODE_LENGTH || loading) return;
        setLoading(true);
        setCodeError(null);
        try {
            const result = await publicAuthService.validatePasswordSetupCode(email, candidate);
            setFirstAccess(!result.firstAccessCompleted);
            setStep("password");
        } catch (error) {
            setCodeError(errorMessage(error, "Não foi possível conferir o código."));
            setCode("");
        } finally {
            setLoading(false);
        }
    }

    async function handleResend() {
        if (resendIn > 0 || resending) return;
        setResending(true);
        const sent = await sendCode(email);
        setResending(false);
        if (sent) {
            setCode("");
            setCodeError(null);
            toast.success("Se o e-mail tiver conta, um novo código chega em instantes.");
        }
    }

    async function handlePasswordSubmit(event: FormEvent) {
        event.preventDefault();
        if (password.length < 8) {
            toast.error("A senha deve ter no mínimo 8 caracteres.");
            return;
        }
        if (password !== passwordConfirmation) {
            toast.error("A senha e a confirmação não conferem.");
            return;
        }
        setLoading(true);
        try {
            await publicAuthService.setupPassword({ email, code, password, passwordConfirmation });
            toast.success("Senha definida com sucesso. Faça login para continuar.");
            router.push("/login");
        } catch (error) {
            if (error instanceof AppException && CODE_ERRORS.has(error.code)) {
                setCode("");
                setCodeError(error.displayMessage);
                setStep("code");
            } else {
                ExceptionCapture.handle(error, { fallbackMessage: "Não foi possível definir a senha." });
            }
        } finally {
            setLoading(false);
        }
    }

    function changeEmail() {
        setStep("email");
        setCode("");
        setCodeError(null);
    }

    const backToLogin = (
        <p className="mt-3 text-sm text-base-content/60">
            <Link href="/login" className="login-forgot">
                Voltar ao login
            </Link>
        </p>
    );

    if (step === "email") {
        return (
            <form key="email" onSubmit={handleEmailSubmit} className="login-form" noValidate>
                <LoginHeading
                    title={mode === "forgot" ? "Esqueci minha senha" : "Definir senha"}
                    subtitle={
                        mode === "forgot"
                            ? "Informe o e-mail da sua conta. Enviaremos um código de 6 números para criar uma nova senha."
                            : "Informe o e-mail que recebeu o código de acesso."
                    }
                />
                <FormInput
                    label="E-mail"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    autoFocus
                    className="gesint-field--login"
                    wrapperClassName="login-field"
                />
                <Button type="submit" className="gesint-btn--block login-submit mt-1" loading={loading}>
                    {mode === "forgot" ? "Enviar código" : "Continuar"}
                </Button>
                {backToLogin}
            </form>
        );
    }

    if (step === "code") {
        return (
            <form
                key="code"
                onSubmit={(event) => {
                    event.preventDefault();
                    void verifyCode(code);
                }}
                className="login-form"
                noValidate
            >
                <LoginHeading
                    title="Confirme seu e-mail"
                    subtitle={`Insira o código de ${CODE_LENGTH} números que foi enviado para o seu e-mail`}
                />
                <p className="login-code__email">{email}</p>
                <InputCode
                    value={code}
                    onValueChange={(next) => {
                        setCode(next);
                        if (codeError) setCodeError(null);
                    }}
                    onComplete={(complete) => void verifyCode(complete)}
                    invalid={Boolean(codeError)}
                    disabled={loading}
                    autoFocus
                />
                {codeError ? (
                    <p className="login-code__error" role="alert">
                        {codeError}
                    </p>
                ) : null}
                <Button
                    type="submit"
                    className="gesint-btn--block login-submit mt-1"
                    loading={loading}
                    disabled={code.length !== CODE_LENGTH}
                >
                    Continuar
                </Button>
                <div className="login-code__resend">
                    <span className="login-code__resend-hint">Não recebeu nenhum código?</span>
                    <Button
                        type="button"
                        variant="outline"
                        className="gesint-btn--block login-submit"
                        loading={resending}
                        disabled={resendIn > 0}
                        onClick={() => void handleResend()}
                    >
                        {resendIn > 0 ? `Reenviar código em ${resendIn}s` : "Reenviar código"}
                    </Button>
                </div>
                <p className="mt-3 text-sm text-base-content/60">
                    <button type="button" className="login-forgot" onClick={changeEmail}>
                        Usar outro e-mail
                    </button>
                    {" · "}
                    <Link href="/login" className="login-forgot">
                        Voltar ao login
                    </Link>
                </p>
            </form>
        );
    }

    return (
        <form key="password" onSubmit={handlePasswordSubmit} className="login-form" noValidate>
            <LoginHeading
                title={firstAccess ? "Bem-vindo ao Gesint" : "Criar nova senha"}
                subtitle={
                    firstAccess
                        ? "Escolha a senha que você vai usar para entrar no Gesint."
                        : "Escolha uma nova senha com no mínimo 8 caracteres."
                }
            />
            <InputPassword
                label="Nova senha"
                autoComplete="new-password"
                value={password}
                onValueChange={setPassword}
                required
                autoFocus
                className="gesint-field--login"
                wrapperClassName="login-field"
            />
            <InputPassword
                label="Confirmar senha"
                autoComplete="new-password"
                value={passwordConfirmation}
                onValueChange={setPasswordConfirmation}
                required
                className="gesint-field--login"
                wrapperClassName="login-field"
            />
            <Button type="submit" className="gesint-btn--block login-submit mt-1" loading={loading}>
                Salvar senha
            </Button>
            {backToLogin}
        </form>
    );
}
