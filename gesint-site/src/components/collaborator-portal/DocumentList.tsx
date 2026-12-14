import {DownloadIcon, FileIcon} from "@/components/collaborator-portal/icons";
import {PortalCard} from "@/components/collaborator-portal/PortalCard";
import {StatusBadge} from "@/components/ui";
import {formatDate} from "@/collaborator-portal/format";
import type {DocumentGroup} from "@/collaborator-portal/types";

/** Documentos por grupo, cada um com o link de download (o site busca o arquivo no backend). */
export function DocumentList({groups}: {groups: DocumentGroup[]}) {
    return (
        <div className="flex flex-col gap-5">
            {groups.map((group) => (
                <PortalCard key={group.id} title={group.title} icon={<FileIcon/>}>
                    <p className="cp-muted">{group.description}</p>
                    {group.documents.length === 0 ? <p className="mt-3 text-ui text-muted">Nada por aqui ainda.</p> : null}
                    <ul className="mt-2">
                        {group.documents.map((document) => (
                            <li key={document.id} className="cp-row">
                                <span className="min-w-0 flex-1">
                                    <span className="flex flex-wrap items-center gap-2 text-ui text-ink">
                                        {document.title}
                                        {document.isNew ? (
                                            <StatusBadge tone="info" className="cp-badge">
                                                Novo
                                            </StatusBadge>
                                        ) : null}
                                    </span>
                                    <span className="block text-small text-muted">
                                        {document.subtitle}
                                        {document.date ? ` · ${formatDate(document.date)}` : ""}
                                    </span>
                                </span>
                                <a
                                    href={document.href}
                                    download
                                    aria-label={`Baixar ${document.title}`}
                                    className="cp-icon-btn text-brand md:w-auto md:gap-2 md:rounded-control md:px-3 md:text-small md:font-medium"
                                >
                                    <DownloadIcon className="size-[18px]"/>
                                    <span className="max-md:hidden">Baixar</span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </PortalCard>
            ))}
        </div>
    );
}
