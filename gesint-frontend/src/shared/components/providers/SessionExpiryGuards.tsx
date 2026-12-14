"use client";

import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { isPublicAppPath } from "@/shared/auth/public-app-path";
import {
    isSessionIdle,
    markSessionActivity,
    readLastSessionActivity,
} from "@/shared/auth/session-activity";
import { setAuthToken } from "@/shared/lib/api.client";
import { signOutToTenantLogin } from "@/shared/lib/sign-out.client";

const INACTIVITY_EVENTS = ["pointerdown", "keydown", "mousemove", "scroll", "touchstart"] as const;
/** Grava a atividade no máximo a cada 15s: mousemove dispara dezenas de vezes por segundo. */
const ACTIVITY_WRITE_THROTTLE_MS = 15_000;
/** Timers ficam parados com o computador suspenso; a checagem periódica pega a volta. */
const EXPIRY_CHECK_INTERVAL_MS = 30_000;
const SESSION_TIME_ZONE = "America/Sao_Paulo";

/** Dia corrente em Brasília: a sessão sem "Lembrar de mim" termina à meia-noite do backend. */
function sessionDay(now: Date = new Date()): string {
    return new Intl.DateTimeFormat("en-CA", { timeZone: SESSION_TIME_ZONE }).format(now);
}

export function SessionExpiryGuards() {
    const { data: session, status } = useSession();
    const pathname = usePathname();
    const onPublicPath = isPublicAppPath(pathname);
    const rememberMe = session?.rememberMe === true;
    const signingOutRef = useRef(false);

    useEffect(() => {
        if (onPublicPath || status !== "authenticated") {
            return;
        }

        const startedOn = sessionDay();
        let lastWrite = 0;

        const expire = (message: string) => {
            if (signingOutRef.current || isPublicAppPath(window.location.pathname)) return;
            signingOutRef.current = true;
            setAuthToken(null);
            toast.error(message);
            void signOutToTenantLogin();
        };

        const check = () => {
            if (isSessionIdle()) {
                expire("Sessão expirada por inatividade. Faça login novamente.");
                return;
            }
            if (!rememberMe && sessionDay() !== startedOn) {
                expire("Sessão encerrada. Faça login novamente.");
            }
        };

        const registerActivity = () => {
            const now = Date.now();
            if (now - lastWrite < ACTIVITY_WRITE_THROTTLE_MS) return;
            // Volta depois do limite: encerra em vez de contar o gesto como uso.
            if (isSessionIdle(now)) {
                check();
                return;
            }
            lastWrite = now;
            markSessionActivity(now);
        };

        const onVisibility = () => {
            if (document.visibilityState === "visible") check();
        };

        // Sessão aberta antes deste controle existir: começa a contar agora.
        if (readLastSessionActivity() === null) {
            markSessionActivity();
        }
        check();

        const timer = window.setInterval(check, EXPIRY_CHECK_INTERVAL_MS);
        document.addEventListener("visibilitychange", onVisibility);
        for (const event of INACTIVITY_EVENTS) {
            window.addEventListener(event, registerActivity, { passive: true });
        }

        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", onVisibility);
            for (const event of INACTIVITY_EVENTS) {
                window.removeEventListener(event, registerActivity);
            }
        };
    }, [onPublicPath, rememberMe, status]);

    useEffect(() => {
        if (status !== "authenticated") {
            signingOutRef.current = false;
        }
    }, [status]);

    return null;
}
