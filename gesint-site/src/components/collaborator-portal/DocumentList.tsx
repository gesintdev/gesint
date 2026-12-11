"use client";

import {useState} from "react";

import {FormNotice} from "@/components/forms";
import {DownloadIcon, FileIcon} from "@/components/collaborator-portal/icons";
import {PortalCard} from "@/components/collaborator-portal/PortalCard";
import {StatusBadge} from "@/components/ui";
import {formatDate} from "@/collaborator-portal/format";
import type {DocumentGroup} from "@/collaborator-portal/types";

/**
 * Documentos por grupo, cada um com o botão de baixar.
 * Demonstração: baixar só avisa. Na integração, abre o PDF gerado pelo backend.
 */
export function DocumentList({groups}: {groups: DocumentGroup[]}) {
    const [requested, setRequested] = useState<string | null>(null);

    return (
        <div className="flex flex-col gap-5">
            <FormNotice show={Boolean(requested)} tone="success">
                Demonstração: “{requested}” será baixado quando o portal estiver ligado ao sistema.
            </FormNotice>
            {groups.map((group) => (
                <PortalCard key={group.id} title={group.title} icon={<FileIcon/>}>
                    <p className="cp-muted">{group.description}</p>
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
                                        {document.subtitle} · {formatDate(document.date)}
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setRequested(document.title)}
                                    aria-label={`Baixar ${document.title}`}
                                    className="cp-icon-btn text-brand md:w-auto md:gap-2 md:rounded-control md:px-3 md:text-small md:font-medium"
                                >
                                    <DownloadIcon className="size-[18px]"/>
                                    <span className="max-md:hidden">Baixar PDF</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </PortalCard>
            ))}
        </div>
    );
}
