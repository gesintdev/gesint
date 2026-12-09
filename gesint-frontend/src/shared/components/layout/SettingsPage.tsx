"use client";

import type { ReactNode } from "react";

import { WorkspacePage } from "@/shared/components/layout/WorkspacePage";

type SettingsPageProps = {
    /** Frase curta na faixa superior: o que a tela configura e onde fica o que não está aqui. */
    description: ReactNode;
    /** Ações da faixa superior, à direita (ex.: Salvar). */
    actions?: ReactNode;
    /** Seções da tela (`FormSection`), empilhadas numa coluna centralizada. */
    children: ReactNode;
};

/**
 * Casca das telas de preferências/configurações (Preferências de ponto, Preferências, Configurações da conta):
 * faixa `crud-list-toolbar` com a descrição e as ações, e corpo rolável com as seções numa coluna centralizada.
 */
export function SettingsPage({ description, actions, children }: SettingsPageProps) {
    return (
        <WorkspacePage>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div className="crud-list-toolbar gesint-settings-page__toolbar">
                    <p className="gesint-settings-page__description">{description}</p>
                    {actions ? <div className="gesint-settings-page__actions">{actions}</div> : null}
                </div>
                <div className="gesint-settings-page__body">
                    <div className="gesint-settings-page__content">{children}</div>
                </div>
            </div>
        </WorkspacePage>
    );
}
