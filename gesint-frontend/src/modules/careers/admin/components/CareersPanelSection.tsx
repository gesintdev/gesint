import type { ReactNode } from "react";

type CareersPanelSectionProps = {
    title: string;
    /** Uma linha sobre o que a seção controla na página pública. */
    description?: ReactNode;
    children: ReactNode;
};

/** Seção dos painéis laterais do editor da página de carreiras (Aparência, Privacidade e SEO). */
export function CareersPanelSection({ title, description, children }: CareersPanelSectionProps) {
    return (
        <section className="grid gap-3 border-t border-(--gesint-border-subtle) pt-5 first:border-t-0 first:pt-0">
            <header className="grid gap-0.5">
                <h3 className="text-[13px] font-semibold text-base-content">{title}</h3>
                {description ? <p className="text-xs leading-relaxed text-base-content/55">{description}</p> : null}
            </header>
            {children}
        </section>
    );
}
