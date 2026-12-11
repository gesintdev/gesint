"use client";

import {AnimatePresence, motion} from "framer-motion";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useCallback, useId, useRef, useState} from "react";

import {BellIcon, ChevronDownIcon, LogoutIcon, UserIcon} from "@/components/collaborator-portal/icons";
import {EASE} from "@/components/motion";
import {Logo} from "@/components/ui";
import {initials} from "@/collaborator-portal/format";
import {isNavActive, portalNav, portalProfileHref} from "@/collaborator-portal/routes";
import {links} from "@/lib/links";
import {useDismiss} from "@/lib/use-dismiss";

type HeaderPerson = {name: string; companyName: string};

/** Topo do portal: marca, menu (desktop), avisos e conta. No celular o menu fica na barra de baixo. */
export function PortalHeader({person, hasUnreadNotices}: {person: HeaderPerson; hasUnreadNotices: boolean}) {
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

                <div className="ml-auto flex items-center gap-1 lg:ml-0">
                    <Link href={`${links.collaboratorPortal}#avisos`} className="cp-icon-btn" aria-label={hasUnreadNotices ? "Avisos da empresa (há novidades)" : "Avisos da empresa"}>
                        <BellIcon/>
                        {hasUnreadNotices ? <span aria-hidden className="cp-dot"/> : null}
                    </Link>
                    <AccountMenu person={person}/>
                </div>
            </div>
        </header>
    );
}

function AccountMenu({person}: {person: HeaderPerson}) {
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
                    <span className="block text-label leading-tight text-muted">{person.companyName}</span>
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
                            <p className="mt-0.5 truncate text-small text-muted">{person.companyName}</p>
                        </div>
                        <div className="px-1.5">
                            <Link href={portalProfileHref} role="menuitem" onClick={close} className="site-menu-row">
                                <UserIcon className="size-[18px]"/>
                                Meu perfil
                            </Link>
                            <div aria-hidden className="my-1 h-px bg-line"/>
                            <Link href={links.collaboratorLogin} role="menuitem" onClick={close} className="site-menu-row site-menu-row--danger">
                                <LogoutIcon className="size-[18px]"/>
                                Sair
                            </Link>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
