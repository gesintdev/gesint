"use client";

import {AnimatePresence, motion} from "framer-motion";
import {useEffect, useState, type MouseEvent, type ReactNode} from "react";

import {EASE} from "@/components/motion";
import type {HeaderNavItem} from "@/components/shell/SiteHeaderShell";
import {SmartLink} from "@/components/SmartLink";

/**
 * Menu do celular do cabeçalho: abre sob o botão com o menu da área e, embaixo, o que a área põe em
 * `children` (portais, conta, ação principal). Fecha ao escolher um destino ou apertar Esc.
 */
export function MobileNav({items, children}: {items: readonly HeaderNavItem[]; children?: ReactNode}) {
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open]);

    // Qualquer link do painel (inclusive os que a área passou em `children`) fecha o menu.
    const closeOnLink = (event: MouseEvent<HTMLDivElement>) => {
        if ((event.target as Element).closest("a")) setOpen(false);
    };

    return (
        <div className="relative lg:hidden">
            <button
                type="button"
                aria-label={open ? "Fechar menu" : "Abrir menu"}
                aria-expanded={open}
                aria-controls="menu-celular"
                onClick={() => setOpen((value) => !value)}
                className="flex size-11 cursor-pointer items-center justify-center rounded-control text-ink"
            >
                <span className="relative block h-3 w-5">
                    <span className={`absolute inset-x-0 top-0 h-px bg-current transition-transform duration-300 ${open ? "translate-y-1.5 rotate-45" : ""}`}/>
                    <span className={`absolute inset-x-0 bottom-0 h-px bg-current transition-transform duration-300 ${open ? "-translate-y-[5px] -rotate-45" : ""}`}/>
                </span>
            </button>

            <AnimatePresence>
                {open && (
                    <motion.div
                        id="menu-celular"
                        initial={{opacity: 0, y: -6}}
                        animate={{opacity: 1, y: 0}}
                        exit={{opacity: 0, y: -6}}
                        transition={{duration: 0.25, ease: EASE}}
                        onClick={closeOnLink}
                        className="absolute right-0 top-full z-20 mt-2 flex w-[19rem] max-w-[calc(100vw-2.5rem)] flex-col gap-1 site-popover p-3"
                    >
                        {items.map((item) => (
                            <SmartLink
                                key={item.href}
                                href={item.href}
                                aria-current={item.current ? "page" : undefined}
                                className="site-menu-link"
                            >
                                {item.label}
                            </SmartLink>
                        ))}
                        {children}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
