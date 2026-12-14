import type {Metadata} from "next";
import {Suspense} from "react";

import {ChangePinForm} from "@/components/collaborator-portal/ChangePinForm";
import {DeviceList} from "@/components/collaborator-portal/DeviceList";
import {BriefcaseIcon, DeviceIcon, KeyIcon, UserIcon} from "@/components/collaborator-portal/icons";
import {PortalCard, PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {PortalLoading} from "@/components/collaborator-portal/PortalLoading";
import {portalData} from "@/collaborator-portal/data";
import {formatDate, initials} from "@/collaborator-portal/format";

export const metadata: Metadata = {title: "Meu perfil"};

function InfoList({items}: {items: {label: string; value?: string}[]}) {
    return (
        <dl className="grid gap-x-6 sm:grid-cols-2">
            {items.map((item) => (
                <div key={item.label} className="border-t border-line py-3 first:border-t-0 sm:nth-2:border-t-0">
                    <dt className="text-small text-muted">{item.label}</dt>
                    <dd className="mt-0.5 text-ui text-ink">{item.value || "—"}</dd>
                </div>
            ))}
        </dl>
    );
}

/** Perfil: dados pessoais e do trabalho (só leitura, quem altera é o RH), PIN e aparelhos conectados. */
export default function CollaboratorProfilePage() {
    return (
        <>
            <PortalPageHead kicker="Perfil" title="Meus dados"/>
            <Suspense fallback={<PortalLoading/>}>
                <ProfileContent/>
            </Suspense>
        </>
    );
}

async function ProfileContent() {
    const [person, devices] = await Promise.all([portalData.collaborator(), portalData.devices()]);
    const name = person.socialName ?? person.name;
    const role = [person.jobTitle, person.department].filter(Boolean).join(" · ");

    return (
        <>
            <div className="mt-7 flex items-center gap-4 md:mt-9">
                <span aria-hidden className="cp-avatar size-14 text-lead">
                    {initials(name)}
                </span>
                <div className="min-w-0">
                    <p className="text-title-sm font-light tracking-section text-ink">{name}</p>
                    {role ? <p className="cp-muted">{role}</p> : null}
                </div>
            </div>

            <div className="mt-7 grid gap-5 lg:grid-cols-2">
                <PortalCard title="Dados pessoais" icon={<UserIcon/>}>
                    <InfoList
                        items={[
                            {label: "Nome", value: person.name},
                            {label: "CPF", value: person.cpf},
                            {label: "Nascimento", value: person.birthDate ? formatDate(person.birthDate) : undefined},
                            {label: "Telefone", value: person.phone},
                            {label: "E-mail", value: person.email},
                            {label: "Endereço", value: person.address},
                        ]}
                    />
                    <p className="mt-3 text-small text-muted">Algo errado? Peça a correção ao RH: os dados vêm do seu cadastro na empresa.</p>
                </PortalCard>

                <PortalCard title="Trabalho" icon={<BriefcaseIcon/>}>
                    <InfoList
                        items={[
                            {label: "Empresa", value: person.companyName},
                            {label: "Unidade", value: person.branchName},
                            {label: "Cargo", value: person.jobTitle},
                            {label: "Setor", value: person.department},
                            {label: "Admissão", value: person.admissionDate ? formatDate(person.admissionDate) : undefined},
                            {label: "Código da empresa", value: person.companyCode},
                        ]}
                    />
                </PortalCard>

                <PortalCard title="PIN de acesso" icon={<KeyIcon/>}>
                    <ChangePinForm/>
                </PortalCard>

                <PortalCard title="Aparelhos conectados" icon={<DeviceIcon/>}>
                    <DeviceList devices={devices}/>
                    <p className="mt-3 text-small text-muted">Não reconhece um aparelho? Desconecte e troque o seu PIN.</p>
                </PortalCard>
            </div>
        </>
    );
}
