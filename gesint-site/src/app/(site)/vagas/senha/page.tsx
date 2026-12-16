import type {Metadata} from "next";
import {Suspense} from "react";

import {PasswordResetForm} from "@/components/job-board/PasswordResetForm";
import {Container} from "@/components/ui";
import {safeReturnPath} from "@/server/job-board/google";

export const metadata: Metadata = {
    title: "Nova senha — Vagas Gesint",
    description: "Crie uma nova senha para a sua conta Gesint.",
    robots: {index: false},
};

export default function PasswordPage({searchParams}: PageProps<"/vagas/senha">) {
    return (
        <Container>
            <Suspense fallback={<div className="jb-auth jb-skeleton h-[360px]"/>}>
                <Password searchParams={searchParams}/>
            </Suspense>
        </Container>
    );
}

async function Password({searchParams}: {searchParams: PageProps<"/vagas/senha">["searchParams"]}) {
    const params = await searchParams;
    const returnTo = safeReturnPath(typeof params.voltar === "string" ? params.voltar : null);
    return (
        <div className="jb-auth">
            <div>
                <h1 className="text-title font-light tracking-section text-ink">Esqueci minha senha</h1>
                <p className="mt-2 text-body text-muted">
                    Enviamos um código para o e-mail da conta. Com ele você cria uma nova senha. Conta criada pelo Google
                    também pode ganhar uma senha por aqui.
                </p>
            </div>
            <PasswordResetForm returnTo={returnTo}/>
        </div>
    );
}
