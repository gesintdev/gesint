import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {Enter} from "@/components/motion";
import {RegisterForm} from "@/components/pages/LoginForm";
import {PageHeading} from "@/components/pages/PageHeading";
import {links} from "@/lib/links";
import {readSessionUserId} from "@/server/session";

export const metadata: Metadata = {title: "Criar conta — Gesint", robots: {index: false}};

export default function RegisterPage() {
    return (
        <Suspense fallback={null}>
            <RegisterContent/>
        </Suspense>
    );
}

async function RegisterContent() {
    if (await readSessionUserId()) redirect(links.hub);

    return (
        <>
            <PageHeading
                eyebrow="CADASTRO"
                lines={["Crie sua", "conta."]}
                description="Use o mesmo e-mail cadastrado nas empresas. A senha daqui vale só para o site."
            />
            <Enter delay={0.35} className="mt-8 md:mt-10">
                <RegisterForm/>
            </Enter>
            <Enter delay={0.45} className="mt-8">
                <Link href={links.login} className="text-[14px] text-muted transition-colors hover:text-ink">
                    ← Já tenho conta
                </Link>
            </Enter>
        </>
    );
}
