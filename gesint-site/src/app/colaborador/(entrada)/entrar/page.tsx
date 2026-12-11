import type {Metadata} from "next";

import {CollaboratorLoginForm} from "@/components/collaborator-portal/entry/CollaboratorLoginForm";
import {Enter} from "@/components/motion";
import {PageHeading} from "@/components/pages/PageHeading";
import {ArrowLink} from "@/components/ui";
import {links} from "@/lib/links";

export const metadata: Metadata = {title: "Entrar — Portal do Colaborador", robots: {index: false}};

export default function CollaboratorLoginPage() {
    return (
        <>
            <PageHeading
                eyebrow="PORTAL DO COLABORADOR"
                lines={["Seu ponto,", "seus documentos."]}
                description="Registre o ponto, acompanhe suas horas e acesse holerites e solicitações, de qualquer aparelho."
            />
            <Enter delay={0.35} className="mt-8 md:mt-10">
                <CollaboratorLoginForm/>
            </Enter>
            <Enter delay={0.5} className="mt-8 border-t border-line pt-6">
                <p className="text-ui text-muted">Você usa o Gesint no trabalho, como RH ou gestor?</p>
                <div className="mt-2">
                    <ArrowLink href={links.login}>Ir para a Área do cliente</ArrowLink>
                </div>
            </Enter>
        </>
    );
}
