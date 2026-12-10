"use client";

import type {ReactNode} from "react";

import {X} from "@/shared/components/icons";

type ModalHeaderProps = {
    title: ReactNode;
    subtitle?: ReactNode;
    /** Ícone do sistema (size-4). O componente desenha a marca ao lado do título. */
    icon?: ReactNode;
    /** Ações à esquerda do fechar. O botão de fechar não se troca. */
    actions?: ReactNode;
    onClose: () => void;
    closeDisabled?: boolean;
};

/**
 * Cabeçalho padrão de modal. Título e fechar saem só daqui —
 * não monte outro X com btn-circle, btn-square ou botão solto.
 */
export function ModalHeader({title, subtitle, icon, actions, onClose, closeDisabled = false}: ModalHeaderProps) {
    return (
        <header className="gesint-modal-header">
            <div className="gesint-modal-header__main">
                {icon ? <span className="gesint-modal-header__icon">{icon}</span> : null}
                <div className="min-w-0">
                    <h3 className="gesint-modal-header__title">{title}</h3>
                    {subtitle != null && subtitle !== false && subtitle !== "" ? (
                        <div className="gesint-modal-header__subtitle">{subtitle}</div>
                    ) : null}
                </div>
            </div>
            <div className="gesint-modal-header__actions">
                {actions}
                <button
                    type="button"
                    className="gesint-btn gesint-btn--ghost gesint-btn--icon-only gesint-modal-header__close"
                    aria-label="Fechar"
                    onClick={(event) => {
                        event.stopPropagation();
                        onClose();
                    }}
                    disabled={closeDisabled}
                >
                    <X className="size-4" strokeWidth={2} />
                </button>
            </div>
        </header>
    );
}
