import { Suspense } from "react";

import { PasswordCodeFlow } from "@/shared/components/auth/PasswordCodeFlow";

/** Primeiro acesso e acesso redefinido: o link do e-mail traz `?email=` e abre direto no código. */
export default function DefinirSenhaPage() {
    return (
        <Suspense fallback={<div className="login-form skeleton-shimmer h-64 w-full rounded-lg" />}>
            <PasswordCodeFlow mode="setup" />
        </Suspense>
    );
}
