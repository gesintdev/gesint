import type {Metadata} from "next";

import {ChangePinForm} from "@/components/collaborator-portal/ChangePinForm";
import {BriefcaseIcon, DeviceIcon, KeyIcon, UserIcon} from "@/components/collaborator-portal/icons";
import {PortalCard, PortalPageHead} from "@/components/collaborator-portal/PortalCard";
import {portalData} from "@/collaborator-portal/data";
import {formatDate, formatDateTime, initials} from "@/collaborator-portal/format";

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
    const person = portalData.collaborator();
    const name = person.socialName ?? person.name;

    return (
        <>
            <PortalPageHead kicker="Perfil" title="Meus dados"/>

            <div className="mt-7 flex items-center gap-4 md:mt-9">
                <span aria-hidden className="cp-avatar size-14 text-lead">
                    {initials(name)}
                </span>
                <div className="min-w-0">
                    <p className="text-title-sm font-light tracking-section text-ink">{name}</p>
                    <p className="cp-muted">
                        {person.jobTitle} · {person.department}
                    </p>
                </div>
            </div>

            <div className="mt-7 grid gap-5 lg:grid-cols-2">
                <PortalCard title="Dados pessoais" icon={<UserIcon/>}>
                    <InfoList
                        items={[
                            {label: "Nome", value: person.name},
                            {label: "CPF", value: person.cpf},
                            {label: "Nascimento", value: formatDate(person.birthDate)},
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
                            {label: "Admissão", value: formatDate(person.admissionDate)},
                            {label: "Código do colaborador", value: person.collaboratorCode},
                        ]}
                    />
                </PortalCard>

                <PortalCard title="PIN de acesso" icon={<KeyIcon/>}>
                    <ChangePinForm/>
                </PortalCard>

                <PortalCard title="Aparelhos conectados" icon={<DeviceIcon/>}>
                    <ul>
                        {portalData.devices().map((device) => (
                            <li key={device.id} className="cp-row">
                                <span className="min-w-0 flex-1">
                                    <span className="block text-ui text-ink">{device.label}</span>
                                    <span className="block text-small text-muted">
                                        {device.current ? "Este aparelho" : `Último acesso ${formatDateTime(device.lastUsedAt)}`}
                                    </span>
                                </span>
                                {device.current ? null : (
                                    <button type="button" className="cp-link cursor-pointer text-danger hover:text-ink">
                                        Desconectar
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                    <p className="mt-3 text-small text-muted">Não reconhece um aparelho? Desconecte e troque o seu PIN.</p>
                </PortalCard>
            </div>
        </>
    );
}
