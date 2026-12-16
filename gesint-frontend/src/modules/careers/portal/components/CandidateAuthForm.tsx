"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";

import { GesintAccountSignIn } from "@/modules/careers/portal/components/GesintAccountSignIn";
import { safeCandidateNext } from "@/modules/careers/portal/lib/candidate-next";
import { careersDisplayName } from "@/modules/careers/shared/components/CareersSiteChrome";
import { careersSiteKeys, careersSiteService } from "@/modules/careers/site/services/careers-site.service";

/**
 * Entrada do portal do candidato desta empresa pela conta Gesint (popup do site). Depois volta para a página de
 * onde veio (`next`).
 */
export function CandidateAuthForm() {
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
        <div className="grid gap-4">
            <p className="text-sm leading-relaxed text-base-content/60">
                Entre com a sua conta Gesint para acompanhar suas candidaturas na {organization}.
            </p>
            <GesintAccountSignIn organization={organization} next={nextPath} onSignedIn={() => router.replace(nextPath)} />
        </div>
    );
}
