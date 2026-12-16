import type { Metadata } from "next";
import { Suspense } from "react";

import { CandidateHandoffClient } from "@/modules/careers/portal/components/CandidateHandoffClient";
import { CandidatePortalShell } from "@/modules/careers/portal/components/CandidatePortalShell";

/** O endereco traz um codigo de uso unico: nao vai em Referer nem para buscadores. */
export const metadata: Metadata = {
    title: "Entrando no portal do candidato",
    referrer: "no-referrer",
    robots: { index: false, follow: false },
};

export default function CandidatePortalHandoffPage() {
    return (
        <CandidatePortalShell title="Entrando no portal do candidato">
            <div className="rounded-xl border border-base-content/10 bg-base-100 p-5 sm:p-6">
                <Suspense fallback={<div className="h-24 w-full animate-pulse rounded-lg bg-base-200" aria-hidden />}>
                    <CandidateHandoffClient />
                </Suspense>
            </div>
        </CandidatePortalShell>
    );
}
