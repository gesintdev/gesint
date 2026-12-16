"use client";

import Link from "next/link";
import {type MouseEvent, type ReactNode, useEffect, useRef} from "react";

import {accountHref, type AccountPage, SITE_ACCOUNT_CHANNEL, type SiteAccountMessage} from "@/account/target";
import {goSignedIn, openAccountPopup, prefersPopup} from "@/components/account/account-popup";

/**
 * "Entrar" / "Criar conta" do Portal de Vagas. No computador abre a conta Gesint num popup e, quando o login
 * termina lá (`/account/concluido`), esta aba recarrega já com a conta. No celular, sem JavaScript ou com o popup
 * bloqueado, é um link comum para a tela da conta, que volta para `returnTo`.
 */
export function AccountLink({
    page,
    returnTo,
    className,
    children,
}: {
    page: Extract<AccountPage, "/account/login" | "/account/signup">;
    returnTo: string;
    className?: string;
    children: ReactNode;
}) {
    const popupRef = useRef<Window | null>(null);
    const href = accountHref(page, {kind: "site", returnTo});

    useEffect(() => {
        if (typeof BroadcastChannel === "undefined") return;
        const channel = new BroadcastChannel(SITE_ACCOUNT_CHANNEL);
        channel.onmessage = (event: MessageEvent<SiteAccountMessage>) => {
            // Só a aba que abriu o popup segue; as outras pegam a sessão na próxima navegação.
            if (event.data?.type !== "signed-in" || !popupRef.current) return;
            const popup = popupRef.current;
            popupRef.current = null;
            channel.postMessage({type: "ack"} satisfies SiteAccountMessage);
            popup.close();
            goSignedIn(returnTo);
        };
        return () => channel.close();
    }, [returnTo]);

    function onClick(event: MouseEvent<HTMLAnchorElement>) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0 || !prefersPopup()) return;
        const popup = openAccountPopup(page, returnTo);
        if (!popup) return; // bloqueado: o link segue na própria aba
        event.preventDefault();
        popup.focus();
        popupRef.current = popup;
    }

    return (
        <Link href={href} className={className} onClick={onClick}>
            {children}
        </Link>
    );
}
