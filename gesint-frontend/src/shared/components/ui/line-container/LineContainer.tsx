import clsx from "clsx";
import type { HTMLAttributes, ReactNode } from "react";

export type LineContainerDirection = "horizontal" | "vertical";
export type LineContainerAlign = "start" | "center" | "end";

export type LineContainerProps = HTMLAttributes<HTMLDivElement> & {
    children: ReactNode;
    /** Eixo dos itens. Padrão: horizontal. */
    direction?: LineContainerDirection;
    /**
     * Posição do grupo dentro do pai (o grupo tem o tamanho dos botões).
     * Padrão: end — ações ficam à direita em listagem, cadastro, modais e alertas.
     */
    align?: LineContainerAlign;
    /** Quebra de linha quando não cabe. Padrão: true. */
    wrap?: boolean;
};

/**
 * Grupo de botões (ou outros controles) com o espaçamento padrão do sistema (`--gesint-space`).
 * Largura e altura seguem o conteúdo. Use sempre que houver mais de um botão lado a lado,
 * para que espaçamento e alinhamento sejam controlados num único lugar.
 */
export function LineContainer({
    children,
    direction = "horizontal",
    align = "end",
    wrap = true,
    className,
    ...props
}: LineContainerProps) {
    return (
        <div
            className={clsx(
                "gesint-line-container",
                `gesint-line-container--${direction}`,
                `gesint-line-container--${align}`,
                !wrap && "gesint-line-container--nowrap",
                className,
            )}
            {...props}
        >
            {children}
        </div>
    );
}
