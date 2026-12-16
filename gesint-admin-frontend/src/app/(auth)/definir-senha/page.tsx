import { Suspense } from "react";

import { AdminPasswordCodeFlow } from "@/shared/components/auth/AdminPasswordCodeFlow";

/** Primeiro acesso e acesso redefinido: o link do e-mail traz `?email=` e abre direto no código. */
export default function DefinirSenhaPage() {
    return (
        <Suspense fallback={<div className="ga-auth-page" />}>
            <AdminPasswordCodeFlow mode="setup" />
        </Suspense>
    );
}
