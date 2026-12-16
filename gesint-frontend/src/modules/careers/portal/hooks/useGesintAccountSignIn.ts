"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
    ACCOUNT_CHANNEL,
    type AccountChannelMessage,
    accountPageUrl,
    type GesintAccountPage,
    newAccountRef,
    openAccountPopup,
    pendingAccountRef,
    prefersPopup,
    rememberAccountRef,
    takeAccountRef,
} from "@/modules/careers/portal/lib/gesint-account";
import { candidatePortalService } from "@/modules/careers/portal/services/candidate-portal.service";
import { ExceptionCapture } from "@/shared/exceptions";

type Options = {
    /** Endereço da conta Gesint no site (`CareersSite.accountUrl`). */
    accountUrl: string | undefined;
    /** Esta empresa na conta Gesint (`CareersSite.accountCompany`). */
    company: string | undefined;
    /** Página desta empresa para onde voltar depois do login (`/careers/...`). */
    next: string;
    onSignedIn?: () => void;
};

/**
 * Abre a conta Gesint (site) num popup e entra nesta empresa com o código que volta dele. Popup bloqueado ou
 * celular: a aba vai ao site e volta pela página de retorno. Ver `lib/gesint-account.ts`.
 */
export function useGesintAccountSignIn({ accountUrl, company, next, onSignedIn }: Options) {
    const [waiting, setWaiting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const pendingRef = useRef<string | null>(null);
    const popupRef = useRef<Window | null>(null);
    const onSignedInRef = useRef(onSignedIn);
    useEffect(() => {
        onSignedInRef.current = onSignedIn;
    }, [onSignedIn]);

    useEffect(() => {
        if (typeof BroadcastChannel === "undefined") {
            return;
        }
        const channel = new BroadcastChannel(ACCOUNT_CHANNEL);
        let handledRef: string | null = null;
        channel.onmessage = async (event: MessageEvent<AccountChannelMessage>) => {
            const message = event.data;
            if (message?.type !== "handoff") {
                return;
            }
            // O popup repetiu o aviso (o efeito dele rodou de novo): só confirma, o código já foi usado.
            if (message.ref === handledRef) {
                channel.postMessage({ type: "ack", ref: message.ref } satisfies AccountChannelMessage);
                return;
            }
            // Só o código pedido por esta aba (outra aba da mesma empresa, ou um retorno forjado, é ignorado).
            const pending = pendingRef.current ?? pendingAccountRef();
            if (!pending || message.ref !== pending) {
                return;
            }
            pendingRef.current = null;
            takeAccountRef(message.ref);
            handledRef = message.ref;
            channel.postMessage({ type: "ack", ref: message.ref } satisfies AccountChannelMessage);
            try {
                await candidatePortalService.loginWithHandoff(message.code);
                setWaiting(false);
                window.focus();
                onSignedInRef.current?.();
            } catch (err) {
                setWaiting(false);
                setError(ExceptionCapture.displayMessage(err, "Não foi possível entrar agora. Tente de novo."));
            }
        };
        return () => channel.close();
    }, []);

    // Popup fechado sem login: o botão volta ao normal.
    useEffect(() => {
        if (!waiting) {
            return;
        }
        const timer = window.setInterval(() => {
            if (popupRef.current?.closed) {
                popupRef.current = null;
                setWaiting(false);
            }
        }, 600);
        return () => window.clearInterval(timer);
    }, [waiting]);

    const start = useCallback(
        (page: GesintAccountPage) => {
            if (!accountUrl || !company) {
                setError("O login está indisponível neste endereço.");
                return;
            }
            setError(null);
            const ref = newAccountRef();
            pendingRef.current = ref;
            rememberAccountRef(ref);
            const usePopup = prefersPopup();
            const popup = usePopup ? openAccountPopup(accountPageUrl(accountUrl, page, { company, next, ref, popup: true })) : null;
            if (popup) {
                popupRef.current = popup;
                popup.focus();
                setWaiting(true);
                return;
            }
            // Sem popup: ida e volta nesta aba (a marca ficou no sessionStorage dela).
            window.location.assign(accountPageUrl(accountUrl, page, { company, next, ref, popup: false }));
        },
        [accountUrl, company, next],
    );

    return { start, waiting, error, ready: Boolean(accountUrl && company) };
}
