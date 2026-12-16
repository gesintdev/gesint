import type { Metadata } from "next";

import { CandidateHandoffClient } from "@/modules/careers/portal/components/CandidateHandoffClient";
import { CandidatePortalShell } from "@/modules/careers/portal/components/CandidatePortalShell";

/** O código de uso único vem no fragmento da URL: não vai ao servidor, ao Referer nem a buscadores. */
export const metadata: Metadata = {
    title: "Entrando no portal do candidato",
    referrer: "no-referrer",
    robots: { index: false, follow: false },
};

export default function CandidatePortalHandoffPage() {
    return (
        <CandidatePortalShell title="Entrando">
            <div className="rounded-xl border border-base-content/10 bg-base-100 p-5 sm:p-6">
                <CandidateHandoffClient />
            </div>
        </CandidatePortalShell>
    );
}
