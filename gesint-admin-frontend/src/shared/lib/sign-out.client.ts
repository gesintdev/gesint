let signingOut = false;

/** A revogação na API não pode segurar a saída se ela estiver lenta ou fora. */
const REVOKE_TIMEOUT_MS = 2_000;

/**
 * Apagar o cookie não basta: o refresh token continuaria renovando a sessão até vencer. O servidor lê o token do
 * cookie httpOnly e revoga na Admin API (S11). Melhor esforço; falha não impede sair.
 */
async function revokeServerSession(): Promise<void> {
    try {
        await fetch("/api/auth/revoke", {
            method: "POST",
            credentials: "same-origin",
            signal: AbortSignal.timeout(REVOKE_TIMEOUT_MS),
        });
    } catch {
        // sessão já morta, API fora ou tempo esgotado: o cookie sai do mesmo jeito
    }
}

/** Revoga a sessão na API, encerra a sessao NextAuth e vai para /login (idempotente). */
export async function signOutToLogin(): Promise<void> {
    if (typeof window === "undefined") return;
    if (signingOut) return;
    signingOut = true;
    try {
        await revokeServerSession();
        const { signOut } = await import("next-auth/react");
        await signOut({ callbackUrl: "/login" });
    } catch {
        window.location.assign("/login");
    } finally {
        signingOut = false;
    }
}
