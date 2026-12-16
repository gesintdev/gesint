"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { safeCandidateNext } from "@/modules/careers/portal/lib/candidate-next";
import {
    ACCOUNT_CHANNEL,
    type AccountChannelMessage,
    readHandoffFragment,
    takeAccountRef,
} from "@/modules/careers/portal/lib/gesint-account";
import { candidatePortalService } from "@/modules/careers/portal/services/candidate-portal.service";
import { ExceptionCapture } from "@/shared/exceptions";

type State = { kind: "working" } | { kind: "done-popup"; next: string } | { kind: "error"; message: string };

/** Quanto o popup espera a aba que o abriu confirmar o código antes de entrar por conta própria. */
const ACK_TIMEOUT_MS = 1500;

/**
 * Troca de cada código uma vez só, mesmo que o efeito rode de novo (modo estrito do React em desenvolvimento): o
 * código é de uso único e a marca da aba é gasta na primeira conferência.
 */
const exchanges = new Map<string, Promise<string | null>>();

function exchangeOnce(code: string, ref: string | null): Promise<string | null> {
    let pending = exchanges.get(code);
    if (!pending) {
        pending = takeAccountRef(ref)
            ? candidatePortalService
                  .loginWithHandoff(code)
                  .then(() => null)
                  .catch((err: unknown) => ExceptionCapture.displayMessage(err, "Não foi possível entrar agora."))
            : Promise.resolve("Este acesso não foi pedido nesta janela. Entre de novo pela página da vaga.");
        exchanges.set(code, pending);
    }
    return pending;
}

/**
 * Volta da conta Gesint (site) a esta empresa. No popup, entrega o código à aba que abriu o login e fecha; sem
 * popup (ou se aquela aba já fechou), troca o código aqui mesmo, desde que esta aba tenha pedido o login.
 */
export function CandidateHandoffClient() {
    const router = useRouter();
    const [state, setState] = useState<State>({ kind: "working" });
    const fragmentRef = useRef<ReturnType<typeof readHandoffFragment> | null>(null);

    useEffect(() => {
        fragmentRef.current ??= readHandoffFragment(window.location.hash);
        const { code, next: rawNext, ref, popup } = fragmentRef.current;
        const next = safeCandidateNext(rawNext);
        // O código sai da barra de endereço e do histórico na hora.
        window.history.replaceState(null, "", window.location.pathname);
        if (!code) {
            setState({ kind: "error", message: "O acesso expirou. Entre de novo pela página da vaga." });
            return;
        }

        let cancelled = false;
        const exchangeHere = async () => {
            const failure = await exchangeOnce(code, ref);
            if (cancelled) return;
            if (failure) setState({ kind: "error", message: failure });
            else router.replace(next);
        };

        if (!popup || !ref || typeof BroadcastChannel === "undefined") {
            void exchangeHere();
            return () => {
                cancelled = true;
            };
        }

        const channel = new BroadcastChannel(ACCOUNT_CHANNEL);
        const fallback = window.setTimeout(() => {
            channel.close();
            void exchangeHere();
        }, ACK_TIMEOUT_MS);
        channel.onmessage = (event: MessageEvent<AccountChannelMessage>) => {
            if (event.data?.type !== "ack" || event.data.ref !== ref) return;
            window.clearTimeout(fallback);
            channel.close();
            setState({ kind: "done-popup", next });
            window.close();
        };
        channel.postMessage({ type: "handoff", ref, code } satisfies AccountChannelMessage);
        return () => {
            cancelled = true;
            window.clearTimeout(fallback);
            channel.close();
        };
    }, [router]);

    if (state.kind === "done-popup") {
        return (
            <div className="grid gap-3 text-sm text-base-content/70" role="status">
                <p>Pronto, você entrou. Já pode fechar esta janela.</p>
                <Link href={state.next} className="link link-primary">
                    Continuar por aqui
                </Link>
            </div>
        );
    }
    if (state.kind === "error") {
        return (
            <div className="grid gap-3 text-sm" role="alert">
                <p className="text-base-content/70">{state.message}</p>
                <Link href="/careers" className="link link-primary">
                    Ver as vagas
                </Link>
            </div>
        );
    }
    return <div className="skeleton-shimmer h-16 w-full rounded-lg" aria-hidden />;
}
