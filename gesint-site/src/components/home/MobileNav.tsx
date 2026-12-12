"use client";

import {AnimatePresence, motion} from "framer-motion";
import {SmartLink} from "@/components/SmartLink";
import {useEffect, useState} from "react";

import {AccessLinks, collaboratorAccessItems} from "@/components/AccessLinks";
import {AccountMark, AccountMenuItems} from "@/components/AccountCard";
import {EASE} from "@/components/motion";
import {ButtonLink} from "@/components/ui";
import type {HeaderAccount} from "@/lib/header-account";
import {links, navItems} from "@/lib/links";

/** Menu do celular: abre sob o botão e fecha ao escolher um destino ou apertar Esc. */
export function MobileNav({account = null}: {account?: HeaderAccount | null}) {
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open]);

    const close = () => setOpen(false);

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
                        className="absolute right-0 top-full z-20 mt-2 flex w-[19rem] max-w-[calc(100vw-2.5rem)] flex-col gap-1 site-popover p-3"
                    >
                        {navItems.map((item) => (
                            <SmartLink key={item.href} href={item.href} onClick={close} className="site-menu-link">
                                {item.label}
                            </SmartLink>
                        ))}
                        {account ? (
                            <div className="mt-1 border-t border-line pt-3">
                                <div className="flex items-center gap-2.5 px-2.5 pb-2">
                                    <AccountMark name={account.name}/>
                                    <span className="min-w-0">
                                        <span className="block truncate text-ui font-medium leading-tight text-ink">{account.name}</span>
                                        <span className="mt-0.5 block truncate text-label leading-snug text-muted">{account.email}</span>
                                    </span>
                                </div>
                                <AccountMenuItems account={account} onNavigate={close}/>
                                <AccessLinks items={collaboratorAccessItems} variant="menu" onNavigate={close}/>
                            </div>
                        ) : (
                            <div className="mt-1 border-t border-line pt-2">
                                <AccessLinks variant="menu" onNavigate={close}/>
                            </div>
                        )}
                        <ButtonLink href={links.contact} onClick={close} className="mt-1 justify-center">
                            Fale com a Gesint
                        </ButtonLink>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
