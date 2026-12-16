import type {ReactNode} from "react";

import {MobileNav} from "@/components/shell/MobileNav";
import {StickyHeader} from "@/components/motion";
import {SmartLink} from "@/components/SmartLink";
import {Container, Divider, Logo} from "@/components/ui";
import {links} from "@/lib/links";

/** Item do menu central. `current`: página atual (filete fixo). `wide`: no cabeçalho só a partir de 1280px. */
export type HeaderNavItem = {label: string; href: string; current?: boolean; wide?: boolean};

/**
 * Cabeçalho do site, o mesmo em todas as áreas públicas (site institucional e Portal de Vagas): logo, menu
 * central, ações à direita e o menu do celular. Cada área troca só o menu (`nav`), as ações (`actions`) e o
 * fim do menu do celular (`mobile`). O logo sempre volta para a página inicial do site; numa área, o nome
 * dela ao lado do logo (`area`) leva ao início da área.
 */
export function SiteHeaderShell({
    area,
    nav,
    navLabel = "Principal",
    actions,
    mobile,
}: {
    /** Área do site (ex.: Portal de Vagas): nome ao lado do logo e o início dela. */
    area?: {label: string; href: string; ariaLabel: string};
    nav: readonly HeaderNavItem[];
    navLabel?: string;
    actions: ReactNode;
    mobile: ReactNode;
}) {
    return (
        <StickyHeader>
            <Container>
                <div className="flex h-header items-center justify-between gap-6 whitespace-nowrap lg:h-header-lg xl:grid xl:grid-cols-[300fr_612fr_352fr]">
                    <div className="site-header-brand">
                        <SmartLink href={links.home} aria-label="Gesint — voltar à página inicial">
                            <Logo className="h-6 lg:h-7"/>
                        </SmartLink>
                        {area ? (
                            <SmartLink href={area.href} aria-label={area.ariaLabel} className="site-header-brand__tag">
                                {area.label}
                            </SmartLink>
                        ) : null}
                    </div>

                    <nav aria-label={navLabel} className="hidden items-center gap-6 lg:flex xl:justify-center xl:gap-8">
                        {nav.map((item) => (
                            <SmartLink
                                key={item.href}
                                href={item.href}
                                aria-current={item.current ? "page" : undefined}
                                className={`site-nav-link group ${item.wide ? "max-xl:hidden" : ""}`}
                            >
                                {item.label}
                                {/* Filete que cresce da esquerda no hover (fixo na página atual). */}
                                <span aria-hidden className="site-nav-link__line"/>
                            </SmartLink>
                        ))}
                    </nav>

                    <div className="hidden items-center justify-end gap-4 lg:flex">{actions}</div>

                    <MobileNav items={nav}>{mobile}</MobileNav>
                </div>
                <Divider className="site-header-divider transition-colors duration-300"/>
            </Container>
        </StickyHeader>
    );
}
