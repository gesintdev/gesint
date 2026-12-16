"use client";

import {AnimatePresence, motion} from "framer-motion";
import Link from "next/link";
import {type ComponentType, useCallback, useId, useRef, useState} from "react";

import {ChevronDownIcon, LogoutIcon} from "@/components/collaborator-portal/icons";
import {LogoutButton} from "@/components/LogoutButton";
import {EASE} from "@/components/motion";
import {initials} from "@/collaborator-portal/format";
import {useDismiss} from "@/lib/use-dismiss";

export type PortalAccountPerson = {name: string; subtitle?: string};
export type PortalAccountLink = {href: string; label: string; icon: ComponentType<{className?: string}>};

/**
 * Conta no topo dos portais (Colaborador e Vagas): avatar com nome, menu com os atalhos da conta e "Sair".
 * No celular o nome aparece dentro do menu.
 */
export function PortalAccountMenu({
    person,
    items,
    logout,
}: {
    person: PortalAccountPerson;
    items: PortalAccountLink[];
    logout: {endpoint: string; redirectTo: string};
}) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const menuId = useId();
    const close = useCallback(() => setOpen(false), []);
    useDismiss(open, rootRef, close);

    return (
        <div ref={rootRef} className="relative">
            <button
                type="button"
                aria-label={`Conta de ${person.name}`}
                aria-expanded={open}
                aria-haspopup="menu"
                aria-controls={menuId}
                onClick={() => setOpen((value) => !value)}
                className="flex h-11 cursor-pointer items-center gap-2.5 rounded-full pr-1.5 pl-0.5 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand"
            >
                <span aria-hidden className="cp-avatar">{initials(person.name)}</span>
                <span className="hidden text-left md:block">
                    <span className="block text-ui leading-tight font-medium text-ink">{person.name}</span>
                    {person.subtitle ? <span className="block text-label leading-tight text-muted">{person.subtitle}</span> : null}
                </span>
                <ChevronDownIcon className={`hidden size-4 text-muted transition-transform duration-300 md:block ${open ? "rotate-180" : ""}`}/>
            </button>
            <AnimatePresence>
                {open && (
                    <motion.div
                        id={menuId}
                        role="menu"
                        initial={{opacity: 0, y: -6}}
                        animate={{opacity: 1, y: 0}}
                        exit={{opacity: 0, y: -6}}
                        transition={{duration: 0.25, ease: EASE}}
                        className="site-dropdown absolute right-0 z-40 mt-2 w-64 max-w-[calc(100vw-1.5rem)] py-2"
                    >
                        <div className="px-4 pt-1.5 pb-3 md:hidden">
                            <p className="truncate text-body leading-tight font-medium text-ink">{person.name}</p>
                            {person.subtitle ? <p className="mt-0.5 truncate text-small text-muted">{person.subtitle}</p> : null}
                        </div>
                        <div className="px-1.5">
                            {items.map(({href, label, icon: Icon}) => (
                                <Link key={href} href={href} role="menuitem" onClick={close} className="site-menu-row">
                                    <Icon className="size-[18px]"/>
                                    {label}
                                </Link>
                            ))}
                            <div aria-hidden className="my-1 h-px bg-line"/>
                            <LogoutButton
                                endpoint={logout.endpoint}
                                redirectTo={logout.redirectTo}
                                role="menuitem"
                                className="site-menu-row site-menu-row--danger w-full"
                            >
                                <LogoutIcon className="size-[18px]"/>
                                Sair
                            </LogoutButton>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
