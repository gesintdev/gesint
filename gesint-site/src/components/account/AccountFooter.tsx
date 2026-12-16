"use client";

import {type MouseEvent, useEffect} from "react";

import {inAccountPopup, openInNewTabKeepingPopup} from "@/components/account/account-popup";
import {links} from "@/lib/links";

const ITEMS = [
    {href: links.contact, label: "Ajuda"},
    {href: links.privacy, label: "Privacidade"},
    {href: links.terms, label: "Termos"},
];

/**
 * Rodapé das telas da conta. Os links abrem numa aba nova; dentro do popup, ele volta para a frente logo depois, para o
 * popup continuar à vista. Também garante a tela do zero: se o navegador devolver a página guardada (voltar/avançar,
 * ou o popup reaberto do cache), recarrega.
 */
export function AccountFooter() {
    useEffect(() => {
        const onShow = (event: PageTransitionEvent) => {
            if (event.persisted) window.location.reload();
        };
        window.addEventListener("pageshow", onShow);
        return () => window.removeEventListener("pageshow", onShow);
    }, []);

    function open(event: MouseEvent<HTMLAnchorElement>, href: string) {
        if (!inAccountPopup() || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        openInNewTabKeepingPopup(href);
    }

    return (
        <footer className="account-footer">
            <span>Gesint · Português (Brasil)</span>
            <nav aria-label="Links da conta" className="flex gap-6">
                {ITEMS.map((item) => (
                    <a key={item.label} href={item.href} target="_blank" rel="noopener" onClick={(event) => open(event, item.href)}>
                        {item.label}
                    </a>
                ))}
            </nav>
        </footer>
    );
}
