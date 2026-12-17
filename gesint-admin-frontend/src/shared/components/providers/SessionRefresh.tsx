"use client";

import { useSession } from "next-auth/react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { setAuthToken } from "@/shared/lib/api.client";
import { signOutToLogin } from "@/shared/lib/sign-out.client";

/** De quanto em quanto tempo, com a aba visível, confere se a sessão ainda vale na Admin API. */
const SESSION_CHECK_INTERVAL_MS = 5 * 60_000;

/** Códigos em que a sessão acabou de verdade. Qualquer outro erro (5xx, rede) é transitório e não desloga. */
const SESSION_DEAD_CODES = new Set([
    "AUTH_REVOKED_REFRESH",
    "AUTH_INVALID_REFRESH",
    "AUTH_EXPIRED_REFRESH",
    "AUTH_SESSION_EXPIRED",
]);

/** Mantém o token em memória sincronizado, reage a falha de refresh e encerra sessão revogada em outro lugar. */
export function SessionRefresh() {
    const { data: session, status } = useSession();
    const signingOutRef = useRef(false);
    // Dep estável (booleano): o refresh token fica só no servidor (S11); a conferência roda em /api/auth/session-check.
    const hasSession = status === "authenticated" && Boolean(session?.accessToken);

    useEffect(() => {
        setAuthToken(session?.accessToken ?? null);
    }, [session?.accessToken]);

    useEffect(() => {
        if (session?.error !== "RefreshAccessTokenError" && session?.error !== "RefreshTokenMissing") {
            return;
        }
        if (signingOutRef.current) return;
        signingOutRef.current = true;
        setAuthToken(null);
        toast.error("Sessão expirada. Faça login novamente.");
        void signOutToLogin();
    }, [session?.error]);

    useEffect(() => {
        if (!hasSession) {
            return;
        }

        let cancelled = false;
        let inFlight = false;

        const checkSession = async () => {
            if (cancelled || signingOutRef.current || inFlight) {
                return;
            }
            inFlight = true;
            try {
                const response = await fetch("/api/auth/session-check", {
                    method: "POST",
                    credentials: "same-origin",
                });
                if (response.ok) {
                    return;
                }
                const payload = (await response.json().catch(() => null)) as { code?: string } | null;
                if (cancelled || signingOutRef.current || !SESSION_DEAD_CODES.has(payload?.code ?? "")) {
                    return;
                }
                signingOutRef.current = true;
                setAuthToken(null);
                toast.error("Sessão encerrada. Faça login novamente.");
                void signOutToLogin();
            } catch {
                // Rede fora: transitório, tenta de novo no próximo ciclo.
            } finally {
                inFlight = false;
            }
        };

        let timer = 0;
        const arm = () => {
            window.clearInterval(timer);
            if (document.visibilityState !== "visible") return;
            void checkSession();
            timer = window.setInterval(() => {
                if (document.visibilityState !== "visible") return;
                void checkSession();
            }, SESSION_CHECK_INTERVAL_MS);
        };

        arm();
        document.addEventListener("visibilitychange", arm);
        return () => {
            cancelled = true;
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", arm);
        };
    }, [hasSession]);

    return null;
}
