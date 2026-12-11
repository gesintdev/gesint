"use client";

import {AnimatePresence, motion, useReducedMotion} from "framer-motion";
import {usePathname} from "next/navigation";
import {useEffect, useState} from "react";

import {isPortalAppPath} from "@/collaborator-portal/routes";
import {EASE} from "@/components/motion";
import {scrollPageToTop} from "@/lib/page-scroll";

const SHOW_AFTER = 480;

/** Botão flutuante: aparece ao descer e devolve a página ao topo. No Portal do Colaborador a barra de baixo ocupa esse canto. */
export function BackToTop() {
    const [visible, setVisible] = useState(false);
    const reduce = useReducedMotion();
    const hidden = isPortalAppPath(usePathname());

    useEffect(() => {
        const onScroll = () => setVisible(window.scrollY > SHOW_AFTER);
        onScroll();
        window.addEventListener("scroll", onScroll, {passive: true});
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    return (
        <AnimatePresence>
            {visible && !hidden ? (
                <motion.button
                    type="button"
                    aria-label="Voltar ao topo"
                    onClick={scrollPageToTop}
                    initial={reduce ? false : {opacity: 0, y: 10}}
                    animate={{opacity: 1, y: 0}}
                    exit={reduce ? undefined : {opacity: 0, y: 10}}
                    transition={{duration: 0.35, ease: EASE}}
                    className="fixed right-4 bottom-4 z-30 flex size-11 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-ink shadow-float transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand md:right-6 md:bottom-6 xl:right-8"
                >
                    <svg viewBox="0 0 16 16" aria-hidden className="size-4">
                        <path d="M8 12.5V3.5M4.5 7 8 3.5 11.5 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                </motion.button>
            ) : null}
        </AnimatePresence>
    );
}
