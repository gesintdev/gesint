"use client";

import {AnimatePresence, motion} from "framer-motion";
import {useEffect, useId, useRef, useState, type ReactNode} from "react";

import {SmartLink} from "@/components/SmartLink";
import {LogoutButton} from "@/components/LogoutButton";
import {EASE} from "@/components/motion";
import type {HeaderAccount} from "@/lib/header-account";
import {links} from "@/lib/links";

const rowClass =
    "flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[14px] text-ink transition-colors hover:bg-surface";
const exitClass =
    "flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[14px] text-[#c83c3c] transition-colors hover:bg-[#fdeeee]";

export function accountInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    const first = parts[0]?.[0] ?? "";
    const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
    const value = (first + last).toUpperCase();
    return value || "?";
}

function MenuIcon({children}: {children: ReactNode}) {
    return (
        <svg viewBox="0 0 20 20" aria-hidden className="size-[18px] shrink-0">
            {children}
        </svg>
    );
}

function AccessIcon() {
    return (
        <MenuIcon>
            <rect x="3.2" y="3.2" width="5.6" height="5.6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.5"/>
            <rect x="11.2" y="3.2" width="5.6" height="5.6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.5"/>
            <rect x="3.2" y="11.2" width="5.6" height="5.6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.5"/>
            <rect x="11.2" y="11.2" width="5.6" height="5.6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.5"/>
        </MenuIcon>
    );
}

function ContractIcon() {
    return (
        <MenuIcon>
            <path d="M6 3.2h5l3.8 3.8V16.2a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.2a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
            <path d="M11 3.2V7h3.8M7.4 11h5.2M7.4 13.8h3.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </MenuIcon>
    );
}

function ExitIcon() {
    return (
        <MenuIcon>
            <path d="M8 4.2H5.6a1 1 0 0 0-1 1v9.6a1 1 0 0 0 1 1H8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            <path d="M10.2 10h6M13.6 7.4 16.2 10l-2.6 2.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </MenuIcon>
    );
}

/** Circulo com as iniciais. O nome fica no menu e no rotulo do botao. */
export function AccountMark({name}: {name: string}) {
    return (
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-medium text-brand">
            {accountInitials(name)}
        </span>
    );
}

/** Acessos, contratos e saida, no mesmo desenho do menu da conta. */
export function AccountMenuItems({
    account,
    redirectTo = links.home,
    onNavigate,
}: {
    account: HeaderAccount;
    redirectTo?: string;
    onNavigate?: () => void;
}) {
    return (
        <>
            <SmartLink href={links.hub} role="menuitem" onClick={onNavigate} className={rowClass}>
                <AccessIcon/>
                Meus acessos
            </SmartLink>
            {account.buyer ? (
                <SmartLink href={links.contracts} role="menuitem" onClick={onNavigate} className={rowClass}>
                    <ContractIcon/>
                    Meus contratos
                </SmartLink>
            ) : null}
            <div aria-hidden className="my-1 h-px bg-line"/>
            <LogoutButton redirectTo={redirectTo} className={exitClass}>
                <ExitIcon/>
                Sair
            </LogoutButton>
        </>
    );
}

/** Conta no cabecalho: avatar e menu com os destinos da pessoa. */
export function AccountCard({account, redirectTo = links.home}: {account: HeaderAccount; redirectTo?: string}) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const menuId = useId();

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") setOpen(false);
        };
        const onPointer = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        };
        window.addEventListener("keydown", onKey);
        window.addEventListener("pointerdown", onPointer);
        return () => {
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("pointerdown", onPointer);
        };
    }, [open]);

    const close = () => setOpen(false);

    return (
        <div ref={rootRef} className="relative">
            <button
                type="button"
                aria-label={`Conta de ${account.name}`}
                aria-expanded={open}
                aria-haspopup="menu"
                aria-controls={menuId}
                onClick={() => setOpen((value) => !value)}
                className={`flex h-11 cursor-pointer items-center gap-1.5 rounded-full pr-1.5 pl-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    open ? "bg-brand-soft/70" : "hover:bg-white"
                }`}
            >
                <AccountMark name={account.name}/>
                <svg
                    viewBox="0 0 12 12"
                    aria-hidden
                    className={`size-3.5 shrink-0 text-muted transition-transform duration-300 ${open ? "rotate-180" : ""}`}
                >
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
                        className="absolute right-0 z-30 mt-2 w-[16.5rem] max-w-[calc(100vw-1.5rem)] rounded-[16px] border border-line bg-white py-2 shadow-[0_10px_32px_rgba(17,29,39,0.12)]"
                    >
                        <div className="px-4 pt-1.5 pb-3">
                            <p className="truncate text-[15px] font-medium leading-tight text-ink">{account.name}</p>
                            <p className="mt-0.5 truncate text-[13px] text-muted">{account.email}</p>
                        </div>
                        <div aria-hidden className="mx-3 h-px bg-line"/>
                        <div className="px-1.5 pt-1.5">
                            <AccountMenuItems account={account} redirectTo={redirectTo} onNavigate={close}/>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
