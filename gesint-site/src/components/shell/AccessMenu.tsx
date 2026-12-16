"use client";

import {AnimatePresence, motion} from "framer-motion";
import {useCallback, useId, useRef, useState, type ComponentType} from "react";

import {BriefcaseIcon, ChartIcon, UserIcon} from "@/components/collaborator-portal/icons";
import {EASE} from "@/components/motion";
import {SmartLink} from "@/components/SmartLink";
import {accessItems, links} from "@/lib/links";
import {useDismiss} from "@/lib/use-dismiss";

type AccessItem = (typeof accessItems)[number];

/** Ícone de cada porta de entrada do site. */
const ICONS: Record<AccessItem["href"], ComponentType<{className?: string}>> = {
    [links.login]: ChartIcon,
    [links.collaboratorPortal]: UserIcon,
    [links.jobs]: BriefcaseIcon,
};

/**
 * "Acessar" no cabeçalho: um botão discreto que abre as portas de entrada do site (Área do cliente,
 * Portal do Colaborador e Portal de Vagas), cada uma com ícone e descrição. Mesmo desenho do menu da conta.
 */
export function AccessMenu({items = accessItems}: {items?: readonly AccessItem[]}) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const menuId = useId();
    const close = useCallback(() => setOpen(false), []);
    useDismiss(open, rootRef, close);

    return (
        <div ref={rootRef} className="relative">
            <button
                type="button"
                aria-expanded={open}
                aria-haspopup="menu"
                aria-controls={menuId}
                onClick={() => setOpen((value) => !value)}
                className={`site-access-trigger ${open ? "site-access-trigger--open" : ""}`}
            >
                Acessar
                <svg viewBox="0 0 12 12" aria-hidden className={`size-3 shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`}>
                    <path d="M2.2 4.4 6 8l3.8-3.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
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
                        className="absolute right-0 z-30 mt-2 w-[20rem] max-w-[calc(100vw-1.5rem)] site-dropdown p-2"
                    >
                        {items.map((item) => {
                            const Icon = ICONS[item.href];
                            return (
                                <SmartLink key={item.href} href={item.href} role="menuitem" onClick={close} className="site-access-item">
                                    <span className="site-access-item__icon">
                                        <Icon/>
                                    </span>
                                    <span className="min-w-0">
                                        <span className="site-access-item__label">{item.label}</span>
                                        <span className="site-access-item__description">{item.description}</span>
                                    </span>
                                </SmartLink>
                            );
                        })}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
