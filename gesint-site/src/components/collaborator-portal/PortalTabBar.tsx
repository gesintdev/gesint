"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";

import {navIcons} from "@/components/collaborator-portal/icons";
import {isNavActive, portalNav} from "@/collaborator-portal/routes";

/** Barra de navegação fixa no rodapé do celular: os cinco destinos ao alcance do polegar. */
export function PortalTabBar() {
    const pathname = usePathname();
    return (
        <nav aria-label="Portal do Colaborador" className="cp-tabbar">
            {portalNav.map((item) => {
                const Icon = navIcons[item.icon];
                const active = isNavActive(pathname, item.href);
                return (
                    <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className="cp-tab">
                        <Icon className="size-[22px]"/>
                        {item.short}
                    </Link>
                );
            })}
        </nav>
    );
}
