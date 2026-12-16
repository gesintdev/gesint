import { Suspense } from "react";

import { CandidateAuthForm } from "@/modules/careers/portal/components/CandidateAuthForm";
import { CandidatePortalShell } from "@/modules/careers/portal/components/CandidatePortalShell";

export default function CandidatePortalRegisterPage() {
    return (
        <CandidatePortalShell title="Criar conta">
            <div className="rounded-xl border border-base-content/10 bg-base-100 p-5 sm:p-6">
                <Suspense fallback={<div className="skeleton-shimmer h-64 rounded-lg" />}>
                    <CandidateAuthForm initialMode="signup" />
                </Suspense>
            </div>
        </CandidatePortalShell>
    );
}
