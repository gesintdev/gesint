"use client";

import { getSession, signOut } from "next-auth/react";

import { isPublicAppPath } from "@/shared/auth/public-app-path";
import { clearSessionActivity } from "@/shared/auth/session-activity";
import { flushLoggingOutOverlay, showLoggingOutOverlay } from "@/shared/lib/logging-out-overlay";
import { resolveLoginCallbackUrl } from "@/shared/lib/tenant";

const DEFAULT_LOGOUT_OVERLAY_MS = 1200;
/** A revogação no backend não pode segurar a saída se a API estiver lenta ou fora. */
const REVOKE_TIMEOUT_MS = 2_000;

function resolveLogoutOverlayMinMs(): number {
    const raw = process.env.NEXT_PUBLIC_LOGOUT_OVERLAY_MS;
    if (!raw) {
        return DEFAULT_LOGOUT_OVERLAY_MS;
    }
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_LOGOUT_OVERLAY_MS;
}

function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Apagar o cookie não basta: o refresh token continuaria renovando no servidor até vencer,
 * e com "Lembrar de mim" isso são dias. Melhor esforço; falha não impede sair.
 */
async function revokeServerSessionNow(): Promise<void> {
    const session = await getSession({ broadcast: false });
    const refreshToken = session?.refreshToken;
    if (!refreshToken) {
        return;
    }
    const { doRequest } = await import("@/shared/lib/api.client");
    await doRequest("/api/v1/auth/logout", {
        method: "POST",
        body: { refreshToken },
        skipAuth: true,
        skipAuthRetry: true,
        responseType: "void",
    });
}

/**
 * O limite vale para tudo, inclusive a leitura da sessão: depois de muito tempo parado o access token
 * venceu, e ler a sessão renova o token no backend antes de revogar — sem limite, a tela
 * "Encerrando sessão" ficava presa esperando essa renovação.
 */
async function revokeServerSession(): Promise<void> {
    try {
        await Promise.race([revokeServerSessionNow(), delay(REVOKE_TIMEOUT_MS)]);
    } catch {
        // sessão já morta ou API fora: o cookie sai do mesmo jeito
    }
}

export async function signOutToTenantLogin(): Promise<void> {
    if (typeof window === "undefined") {
        return;
    }
    // /careers e /ponto: limpa cookie se necessário, mas nunca redireciona para /login.
    clearSessionActivity();
    if (isPublicAppPath(window.location.pathname)) {
        await signOut({ redirect: false });
        return;
    }
    const loginUrl = resolveLoginCallbackUrl();
    const minOverlayMs = resolveLogoutOverlayMinMs();
    const startedAt = Date.now();
    showLoggingOutOverlay();
    await flushLoggingOutOverlay();
    try {
        // Limpa cache do bootstrap antes do redirect (queryClient global nao esta acessivel aqui).
        // O AppBootstrapProvider remove queries ao ficar unauthenticated.
        await revokeServerSession();
        await signOut({ redirect: false });
    } finally {
        const remainingMs = Math.max(0, minOverlayMs - (Date.now() - startedAt));
        if (remainingMs > 0) {
            await delay(remainingMs);
        }
        window.location.replace(loginUrl);
    }
}
