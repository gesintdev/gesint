import { Suspense } from "react";

import { PasswordCodeFlow } from "@/shared/components/auth/PasswordCodeFlow";

export default function EsqueciSenhaPage() {
    return (
        <Suspense fallback={<div className="login-form skeleton-shimmer h-64 w-full rounded-lg" />}>
            <PasswordCodeFlow mode="forgot" />
        </Suspense>
    );
}
