import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import {Suspense} from "react";

import {Enter} from "@/components/motion";
import {LoginForm} from "@/components/pages/LoginForm";
import {PageHeading} from "@/components/pages/PageHeading";
import {ArrowLink} from "@/components/ui";
import {links} from "@/lib/links";
import {readSessionUserId} from "@/server/session";

export const metadata: Metadata = {title: "Entrar — Gesint", robots: {index: false}};

export default function LoginPage() {
    return (
        <Suspense fallback={null}>
            <LoginContent/>
        </Suspense>
    );
}

async function LoginContent() {
    if (await readSessionUserId()) redirect(links.hub);

    return (
        <>
            <PageHeading
                eyebrow="ÁREA DO CLIENTE"
                lines={["Entrar no", "Gesint."]}
                description="A conta do site reúne as empresas em que este e-mail já tem acesso. A senha de cada empresa é informada no sistema."
            />
            <Enter delay={0.35} className="mt-8 md:mt-10">
                <LoginForm/>
            </Enter>
            <Enter delay={0.45} className="mt-8 text-[14px] text-muted">
                Ainda não tem conta no site?
                <Link href={links.register} className="mt-2 block w-fit font-medium text-brand transition-colors hover:text-brand-hover">
                    Criar conta
                </Link>
            </Enter>
            <Enter delay={0.5} className="mt-8 border-t border-line pt-6">
                <p className="text-[14px] text-muted">Sua empresa ainda não usa a Gesint?</p>
                <div className="mt-2">
                    <ArrowLink href={links.contact}>Fale com a Gesint</ArrowLink>
                </div>
            </Enter>
        </>
    );
}
