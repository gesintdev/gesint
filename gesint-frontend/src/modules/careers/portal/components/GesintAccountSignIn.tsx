"use client";

import { useQuery } from "@tanstack/react-query";

import { useGesintAccountSignIn } from "@/modules/careers/portal/hooks/useGesintAccountSignIn";
import { careersSiteKeys, careersSiteService } from "@/modules/careers/site/services/careers-site.service";
import { Button } from "@/shared/components/ui/Button";

/**
 * Entrar ou criar a conta do candidato nesta empresa. A conta é a conta Gesint (a mesma do Portal de Vagas), e a
 * tela de login fica no site: abre num popup e, ao terminar, o candidato já está dentro aqui.
 */
export function GesintAccountSignIn({
    organization,
    next,
    onSignedIn,
}: {
    organization: string;
    /** Página desta empresa para onde voltar se o login acontecer sem popup (`/careers/...`). */
    next: string;
    onSignedIn?: () => void;
}) {
    const siteQuery = useQuery({
        queryKey: careersSiteKeys.site,
        queryFn: () => careersSiteService.getSite(),
        staleTime: 5 * 60_000,
    });
    const { start, waiting, error, ready } = useGesintAccountSignIn({
        accountUrl: siteQuery.data?.accountUrl,
        company: siteQuery.data?.accountCompany,
        next,
        onSignedIn,
    });

    return (
        <div className="grid gap-4">
            <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={() => start("login")} disabled={!ready} loading={waiting}>
                    Entrar com a conta Gesint
                </Button>
                <Button type="button" variant="outline" onClick={() => start("signup")} disabled={!ready || waiting}>
                    Criar conta
                </Button>
            </div>
            {waiting ? (
                <p className="text-sm text-base-content/60" role="status">
                    Continue na janela da conta Gesint que abriu. Não apareceu?{" "}
                    <button type="button" className="link link-primary" onClick={() => start("login")}>
                        Abrir de novo
                    </button>
                </p>
            ) : null}
            {error ? (
                <p className="text-sm text-error" role="alert">
                    {error}
                </p>
            ) : null}
            <p className="text-xs leading-relaxed text-base-content/50">
                A {organization} recruta com o Gesint. A conta Gesint é a mesma para se candidatar em outras empresas que
                usam o Gesint; você entra com o Google ou com e-mail e senha.
            </p>
        </div>
    );
}
