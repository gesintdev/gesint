"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";

import { publicAuthService } from "@/modules/root/services/public-auth.service";
import { AdminAuthLayout } from "@/shared/components/auth/AdminAuthLayout";
import { AdminInput } from "@/shared/components/ui/admin/AdminField";
import { InputCode, InputPassword } from "@/shared/components/ui/input/index";
import { AppException, ExceptionCapture } from "@/shared/exceptions";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Erros que pedem outro código: voltam para o passo do código com a mensagem. */
const CODE_ERRORS = new Set(["AUTH_INVALID_ACCESS_TOKEN", "AUTH_ACCESS_CODE_ATTEMPTS"]);

type Step = "email" | "code" | "password";

function errorMessage(error: unknown, fallback: string): string {
    return error instanceof AppException ? error.displayMessage || fallback : fallback;
}

/**
 * Nova senha do Gesint Admin por código de 6 números enviado ao e-mail: e-mail → código → senha.
 * Mesmo fluxo do ERP (`PasswordCodeFlow` do gesint-frontend), no visual do Admin.
 *
 * `forgot`: o e-mail dispara o envio do código. `setup`: o código já chegou (link traz `?email=`).
 */
export function AdminPasswordCodeFlow({ mode }: { mode: "forgot" | "setup" }) {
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
    const [error, setError] = useState("");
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
        } catch (err) {
            ExceptionCapture.handle(err, { fallbackMessage: "Não foi possível enviar o código." });
            return false;
        }
    }

    async function handleEmailSubmit(event: FormEvent) {
        event.preventDefault();
        const address = email.trim();
        if (!EMAIL_PATTERN.test(address)) {
            setError("Informe um e-mail válido.");
            return;
        }
        setError("");
        setEmail(address);
        setCode("");
        setCodeError(null);
        if (mode === "setup") {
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
        } catch (err) {
            setCodeError(errorMessage(err, "Não foi possível conferir o código."));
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
            setError("A senha deve ter no mínimo 8 caracteres.");
            return;
        }
        if (password !== passwordConfirmation) {
            setError("A senha e a confirmação não conferem.");
            return;
        }
        setLoading(true);
        setError("");
        try {
            await publicAuthService.setupPassword({ email, code, password, passwordConfirmation });
            toast.success("Senha definida com sucesso. Faça login para continuar.");
            router.push("/login");
        } catch (err) {
            if (err instanceof AppException && CODE_ERRORS.has(err.code)) {
                setCode("");
                setCodeError(err.displayMessage);
                setStep("code");
            } else {
                ExceptionCapture.handle(err, { fallbackMessage: "Não foi possível definir a senha." });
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

    if (step === "email") {
        return (
            <AdminAuthLayout
                title={mode === "forgot" ? "Esqueci minha senha" : "Definir senha"}
                subtitle={
                    mode === "forgot"
                        ? "Informe o e-mail da sua conta. Enviaremos um código de 6 números para criar uma nova senha."
                        : "Informe o e-mail que recebeu o código de acesso."
                }
            >
                <form key="email" className="ga-auth-form" onSubmit={(e) => void handleEmailSubmit(e)} noValidate>
                    <AdminInput label="E-mail" value={email} onChange={setEmail} type="email" required />
                    {error ? <div className="ga-auth-error-inline">{error}</div> : null}
                    <button type="submit" className="ga-auth-submit" disabled={loading}>
                        {loading ? "Enviando..." : mode === "forgot" ? "Enviar código" : "Continuar"}
                    </button>
                    <div className="ga-auth-links ga-auth-links--center">
                        <Link href="/login">Voltar ao login</Link>
                    </div>
                </form>
            </AdminAuthLayout>
        );
    }

    if (step === "code") {
        return (
            <AdminAuthLayout
                title="Confirme seu e-mail"
                subtitle={`Insira o código de ${CODE_LENGTH} números que foi enviado para o seu e-mail`}
            >
                <form
                    key="code"
                    className="ga-auth-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void verifyCode(code);
                    }}
                    noValidate
                >
                    <div className="ga-auth-code-email">{email}</div>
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
                        <div className="ga-auth-error-inline" role="alert">
                            {codeError}
                        </div>
                    ) : null}
                    <button
                        type="submit"
                        className="ga-auth-submit"
                        disabled={loading || code.length !== CODE_LENGTH}
                    >
                        {loading ? "Conferindo..." : "Continuar"}
                    </button>
                    <div className="ga-auth-resend">
                        <span className="ga-auth-muted">Não recebeu nenhum código?</span>
                        <button
                            type="button"
                            className="ga-auth-submit ga-auth-submit--soft"
                            disabled={resending || resendIn > 0}
                            onClick={() => void handleResend()}
                        >
                            {resending
                                ? "Enviando..."
                                : resendIn > 0
                                  ? `Reenviar código em ${resendIn}s`
                                  : "Reenviar código"}
                        </button>
                    </div>
                    <div className="ga-auth-links ga-auth-links--center">
                        <button type="button" className="ga-auth-link-button" onClick={changeEmail}>
                            Usar outro e-mail
                        </button>
                        <Link href="/login">Voltar ao login</Link>
                    </div>
                </form>
            </AdminAuthLayout>
        );
    }

    return (
        <AdminAuthLayout
            title={firstAccess ? "Bem-vindo ao Gesint Admin" : "Criar nova senha"}
            subtitle={
                firstAccess
                    ? "Escolha a senha que você vai usar para entrar no Gesint Admin."
                    : "Escolha uma nova senha com no mínimo 8 caracteres."
            }
        >
            <form key="password" className="ga-auth-form" onSubmit={(e) => void handlePasswordSubmit(e)} noValidate>
                <InputPassword
                    label="Nova senha"
                    value={password}
                    onValueChange={setPassword}
                    autoComplete="new-password"
                    required
                />
                <InputPassword
                    label="Confirmar senha"
                    value={passwordConfirmation}
                    onValueChange={setPasswordConfirmation}
                    autoComplete="new-password"
                    required
                />
                {error ? <div className="ga-callout-error">{error}</div> : null}
                <button type="submit" className="ga-auth-submit" disabled={loading}>
                    {loading ? "Salvando..." : "Salvar senha"}
                </button>
                <div className="ga-auth-links ga-auth-links--center">
                    <Link href="/login">Voltar ao login</Link>
                </div>
            </form>
        </AdminAuthLayout>
    );
}
