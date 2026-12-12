import type {ReactNode} from "react";

/** Cartão do portal: título com ícone, ação à direita e corpo. */
export function PortalCard({
    title,
    icon,
    action,
    id,
    className = "",
    bodyClassName = "",
    children,
}: {
    title?: ReactNode;
    icon?: ReactNode;
    action?: ReactNode;
    id?: string;
    className?: string;
    bodyClassName?: string;
    children: ReactNode;
}) {
    return (
        <section id={id} className={`cp-card ${className}`}>
            {title ? (
                <div className="cp-card__head">
                    <h2 className="cp-card__title">
                        {icon ? <span className="cp-icon-chip">{icon}</span> : null}
                        {title}
                    </h2>
                    {action}
                </div>
            ) : null}
            <div className={`cp-card__body ${bodyClassName}`}>{children}</div>
        </section>
    );
}

/** Cabeçalho das páginas do portal. */
export function PortalPageHead({kicker, title, subtitle, action}: {kicker?: string; title: ReactNode; subtitle?: ReactNode; action?: ReactNode}) {
    return (
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
                {kicker ? <p className="cp-kicker">{kicker}</p> : null}
                <h1 className="cp-title">{title}</h1>
                {subtitle ? <p className="cp-subtitle">{subtitle}</p> : null}
            </div>
            {action}
        </div>
    );
}
