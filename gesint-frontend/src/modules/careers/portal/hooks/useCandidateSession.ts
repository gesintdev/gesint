"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import {
    type CandidateSession,
    clearCandidateSession,
    readCandidateSession,
} from "@/modules/careers/portal/lib/candidate-session";

export function useCandidateSession() {
    const [session, setSession] = useState<CandidateSession | null>(null);
    const [ready, setReady] = useState(false);
    const queryClient = useQueryClient();
    const accountRef = useRef<string | null | undefined>(undefined);

    const refresh = useCallback(() => {
        const next = readCandidateSession();
        // Outra conta (ou nenhuma): nada do candidato anterior pode continuar em cache na tela.
        const account = next?.email ?? null;
        if (accountRef.current !== undefined && accountRef.current !== account) {
            void queryClient.resetQueries({ queryKey: ["candidate-portal"] });
        }
        accountRef.current = account;
        setSession(next);
        setReady(true);
    }, [queryClient]);

    useEffect(() => {
        refresh();
        const onChange = () => refresh();
        window.addEventListener("gesint-candidate-session", onChange);
        window.addEventListener("storage", onChange);
        return () => {
            window.removeEventListener("gesint-candidate-session", onChange);
            window.removeEventListener("storage", onChange);
        };
    }, [refresh]);

    const logout = useCallback(() => {
        clearCandidateSession();
    }, []);

    return { session, ready, isAuthenticated: Boolean(session), refresh, logout };
}
