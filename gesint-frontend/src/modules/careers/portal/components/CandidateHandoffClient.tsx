"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { safeCandidateNext } from "@/modules/careers/portal/lib/candidate-next";
import { candidatePortalService } from "@/modules/careers/portal/services/candidate-portal.service";
import { ExceptionCapture } from "@/shared/exceptions";

/**
 * Volta do login unico: troca o codigo de uso unico (60 s) pelo acesso a este portal e segue para a pagina pedida.
 * O codigo sai da barra de enderecos antes da troca, para nao ficar no historico.
 */
export function CandidateHandoffClient() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [error, setError] = useState<string | null>(null);
    const started = useRef(false);

    useEffect(() => {
        if (started.current) return;
        started.current = true;
        const code = searchParams.get("code") ?? "";
        const next = safeCandidateNext(searchParams.get("next"));
        window.history.replaceState(null, "", window.location.pathname);
        if (!code) {
            router.replace(`/careers/portal/login?next=${encodeURIComponent(next)}`);
            return;
        }
        candidatePortalService
            .loginWithHandoff(code)
            .then(() => router.replace(next))
            .catch((err: unknown) =>
                setError(ExceptionCapture.displayMessage(err, "Não foi possível concluir o login. Tente de novo.")),
            );
    }, [router, searchParams]);

    if (!error) {
        return <div className="h-24 w-full animate-pulse rounded-lg bg-base-200" aria-busy="true" aria-label="Entrando" />;
    }
    return (
        <div className="grid gap-3">
            <p className="text-sm text-error">{error}</p>
            <Link href="/careers/portal/login" className="text-sm font-semibold text-primary">
                Entrar de novo
            </Link>
        </div>
    );
}
