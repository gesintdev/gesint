"use client";

import {useEffect, useState} from "react";

import {SITE_ACCOUNT_CHANNEL, type SiteAccountMessage} from "@/account/target";
import {AccountPanel} from "@/components/account/AccountPanel";

/** Quanto esperar a aba de origem responder antes de seguir nesta janela. */
const ACK_TIMEOUT_MS = 1500;

/**
 * Um canal por página, aberto uma vez só. Recriar o canal a cada efeito (o React monta duas vezes em
 * desenvolvimento) perde a resposta: ela chega antes de o canal novo estar registrado no navegador.
 */
let pageChannel: BroadcastChannel | null = null;
let announced = false;

function channel(): BroadcastChannel {
    pageChannel ??= new BroadcastChannel(SITE_ACCOUNT_CHANNEL);
    return pageChannel;
}

/**
 * Popup do Portal de Vagas depois do login: avisa a aba de origem e, quando ela confirma (já está recarregando com
 * a conta), fecha. Não depende de `window.opener`, que o login com Google pode cortar. Sem confirmação (a aba de
 * origem saiu, ou esta tela foi aberta à mão), segue para a página de volta aqui mesmo.
 */
export function SitePopupDone({returnTo}: {returnTo: string}) {
    const [confirmed, setConfirmed] = useState(false);

    useEffect(() => {
        if (typeof BroadcastChannel === "undefined") {
            window.location.replace(returnTo);
            return;
        }
        const timer = window.setTimeout(() => window.location.replace(returnTo), ACK_TIMEOUT_MS);
        const onMessage = (event: MessageEvent<SiteAccountMessage>) => {
            if (event.data?.type !== "ack") return;
            window.clearTimeout(timer);
            setConfirmed(true);
            window.close();
        };
        channel().addEventListener("message", onMessage);
        if (!announced) {
            announced = true;
            channel().postMessage({type: "signed-in"} satisfies SiteAccountMessage);
        }
        return () => {
            window.clearTimeout(timer);
            channel().removeEventListener("message", onMessage);
        };
    }, [returnTo]);

    return (
        <AccountPanel stepKey="done" title="Pronto, você entrou" lead={confirmed ? "Pode fechar esta janela." : "Voltando ao Portal de Vagas…"}>
            {confirmed ? (
                <a href={returnTo} className="account-inline-link">
                    Continuar por aqui
                </a>
            ) : null}
        </AccountPanel>
    );
}
