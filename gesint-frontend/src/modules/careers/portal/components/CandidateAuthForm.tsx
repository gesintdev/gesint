"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";

import { CandidateAccountForm, type CandidateAccountMode } from "@/modules/careers/portal/components/CandidateAccountForm";
import { safeCandidateNext } from "@/modules/careers/portal/lib/candidate-next";
import { careersDisplayName } from "@/modules/careers/shared/components/CareersSiteChrome";
import { careersSiteKeys, careersSiteService } from "@/modules/careers/site/services/careers-site.service";

/**
 * Entrada do portal do candidato desta empresa: entrar, criar conta ou nova senha, sem sair da página.
 * Depois volta para a página de onde veio (`next`).
 */
export function CandidateAuthForm({ initialMode = "login" }: { initialMode?: CandidateAccountMode }) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const nextPath = safeCandidateNext(searchParams.get("next"));
    const siteQuery = useQuery({
        queryKey: careersSiteKeys.site,
        queryFn: () => careersSiteService.getSite(),
        staleTime: 5 * 60_000,
    });
    const organization = siteQuery.data
        ? careersDisplayName(siteQuery.data.branding, siteQuery.data.organizationName)
        : "Esta empresa";

    return (
        <CandidateAccountForm
            organization={organization}
            initialMode={initialMode}
            onSignedIn={() => router.replace(nextPath)}
        />
    );
}
