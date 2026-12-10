import clsx from "clsx";
import type { ReactNode } from "react";

type PanelColumnProps = {
    title: ReactNode;
    description?: ReactNode;
    /** Ação à direita do título (ex.: "+ Perfil"). */
    action?: ReactNode;
    /** Coluna de navegação (sistemas, filiais): fundo levemente destacado. */
    muted?: boolean;
    /** Bordas e largura vêm do grid que monta as colunas. */
    className?: string;
    children: ReactNode;
};

/**
 * Coluna de painel mestre-detalhe (ex.: Sistemas | Perfis | Ações): cabeçalho com título e
 * descrição e o conteúdo abaixo. Espaçamentos pelo token padrão (`--gesint-space`).
 */
export function PanelColumn({ title, description, action, muted = false, className, children }: PanelColumnProps) {
    return (
        <div className={clsx("gesint-panel-column", muted && "gesint-panel-column--muted", className)}>
            <div className="gesint-panel-column__header">
                <div className="min-w-0 flex-1">
                    <h3 className="gesint-panel-column__title">{title}</h3>
                    {description ? <p className="gesint-panel-column__description">{description}</p> : null}
                </div>
                {action}
            </div>
            {children}
        </div>
    );
}

/** Conteúdo da coluna com rolagem própria e o padding padrão. */
export function PanelColumnBody({ className, children }: { className?: string; children: ReactNode }) {
    return <div className={clsx("gesint-panel-column__body", className)}>{children}</div>;
}

/** Lista de itens (cards) da coluna: rolagem própria e espaço padrão entre os itens. */
export function PanelColumnList({ className, children }: { className?: string; children: ReactNode }) {
    return <ul className={clsx("gesint-panel-column__body gesint-panel-column__list", className)}>{children}</ul>;
}

/** Aviso de lista vazia dentro de {@link PanelColumnList}. */
export function PanelColumnEmpty({ children }: { children: ReactNode }) {
    return <li className="gesint-panel-column__empty">{children}</li>;
}
