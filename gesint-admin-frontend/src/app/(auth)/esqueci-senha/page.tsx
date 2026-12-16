import { Suspense } from "react";

import { AdminPasswordCodeFlow } from "@/shared/components/auth/AdminPasswordCodeFlow";

export default function EsqueciSenhaPage() {
    return (
        <Suspense fallback={<div className="ga-auth-page" />}>
            <AdminPasswordCodeFlow mode="forgot" />
        </Suspense>
    );
}
