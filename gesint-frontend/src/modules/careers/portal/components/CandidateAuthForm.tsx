"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";

import { safeCandidateNext } from "@/modules/careers/portal/lib/candidate-next";
import {
    candidatePortalKeys,
    candidatePortalService,
} from "@/modules/careers/portal/services/candidate-portal.service";
import { Button } from "@/shared/components/ui/Button";
import { InputPassword, InputString } from "@/shared/components/ui/input/index";
import { ExceptionCapture } from "@/shared/exceptions";

/**
 * Entrada do portal do candidato. O caminho principal e a conta Gesint (login unico no site, que devolve o
 * candidato a este portal ja conectado). E-mail e senha ficam so para quem ja tinha conta aqui.
 */
export function CandidateAuthForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const nextPath = safeCandidateNext(searchParams.get("next"));

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const providersQuery = useQuery({
        queryKey: candidatePortalKeys.providers,
        queryFn: () => candidatePortalService.getProviders(),
        staleTime: 60_000,
    });
    const siteLoginUrl = providersQuery.data?.siteLoginUrl
        ? `${providersQuery.data.siteLoginUrl}&destino=${encodeURIComponent(nextPath)}`
        : null;

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);
        setSubmitting(true);
        try {
            await candidatePortalService.login({ email: email.trim(), password });
            router.replace(nextPath);
        } catch (err) {
            setError(ExceptionCapture.displayMessage(err, "E-mail ou senha inválidos."));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="grid gap-4">
            {siteLoginUrl ? (
                <a href={siteLoginUrl} className="gesint-btn gesint-btn--primary w-full justify-center">
                    Entrar com a conta Gesint
                </a>
            ) : providersQuery.isPending ? (
                <div className="h-[var(--gesint-control-h)] w-full animate-pulse rounded-lg bg-base-200" aria-hidden />
            ) : null}
            <p className="text-center text-xs text-base-content/55">
                Com Google ou e-mail, a mesma conta em todas as empresas que usam o Gesint.
            </p>

            <div className="relative my-1 text-center text-xs text-base-content/45">
                <span className="relative z-10 bg-base-100 px-2">ou</span>
                <div className="absolute inset-x-0 top-1/2 border-t border-base-content/10" />
            </div>

            {showPassword ? (
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <InputString
                        label="E-mail"
                        required
                        type="email"
                        value={email}
                        onValueChange={setEmail}
                        autoComplete="email"
                    />
                    <InputPassword
                        label="Senha"
                        required
                        value={password}
                        onValueChange={setPassword}
                        autoComplete="current-password"
                    />
                    {error ? <p className="text-sm text-error">{error}</p> : null}
                    <Button type="submit" variant="secondary" className="w-full" loading={submitting}>
                        Entrar com senha
                    </Button>
                </form>
            ) : (
                <Button type="button" variant="ghost" className="w-full" onClick={() => setShowPassword(true)}>
                    Já tenho senha neste portal
                </Button>
            )}
        </div>
    );
}
