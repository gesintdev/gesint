import type {Metadata} from "next";
import Link from "next/link";

import {FirstAccessForm} from "@/components/collaborator-portal/entry/FirstAccessForm";
import {Enter} from "@/components/motion";
import {PageHeading} from "@/components/pages/PageHeading";
import {links} from "@/lib/links";

export const metadata: Metadata = {title: "Primeiro acesso — Portal do Colaborador", robots: {index: false}};

export default function CollaboratorFirstAccessPage() {
    return (
        <>
            <PageHeading
                eyebrow="PORTAL DO COLABORADOR"
                lines={["Primeiro", "acesso."]}
                description="Confirme quem você é com os dados que o RH entregou e crie o PIN de 6 números que você vai usar para entrar."
            />
            <Enter delay={0.35} className="mt-8 md:mt-10">
                <FirstAccessForm/>
            </Enter>
            <Enter delay={0.45} className="mt-8 text-ui text-muted">
                Já tem acesso?{" "}
                <Link href={links.collaboratorLogin} className="font-medium text-brand hover:text-brand-hover">
                    Entrar
                </Link>
            </Enter>
        </>
    );
}
