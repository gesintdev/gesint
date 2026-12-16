"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";

import {UserIcon} from "@/components/collaborator-portal/icons";
import {PortalAccountMenu} from "@/components/PortalAccountMenu";
import {Logo} from "@/components/ui";
import {isNavActive, portalNav, portalProfileHref} from "@/collaborator-portal/routes";
import {links} from "@/lib/links";

type HeaderPerson = {name: string; companyName?: string};

/** Topo do portal: marca, menu (desktop) e conta. No celular o menu fica na barra de baixo. Sem `person`, enquanto carrega. */
export function PortalHeader({person}: {person?: HeaderPerson}) {
    const pathname = usePathname();

    return (
        <header className="cp-header">
            <div className="cp-header__inner">
                <Link href={links.collaboratorPortal} className="cp-brand" aria-label="Portal do Colaborador — início">
                    <Logo className="h-6 md:h-7"/>
                    <span className="cp-brand__label">Colaborador</span>
                </Link>

                <nav aria-label="Portal do Colaborador" className="cp-nav">
                    {portalNav.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={isNavActive(pathname, item.href) ? "page" : undefined}
                            className="cp-nav-link"
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <div className="ml-auto flex min-h-11 items-center gap-1 lg:ml-0">{person ? (
                        <PortalAccountMenu
                            person={{name: person.name, subtitle: person.companyName}}
                            items={[{href: portalProfileHref, label: "Meu perfil", icon: UserIcon}]}
                            logout={{endpoint: "/api/colaborador/sair", redirectTo: links.collaboratorLogin}}
                        />
                    ) : null}</div>
            </div>
        </header>
    );
}
