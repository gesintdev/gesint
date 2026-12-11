/** Código da resposta 503 do proxy de login quando a Admin API não respondeu. */
export const ADMIN_API_UNAVAILABLE = "ADMIN_API_UNAVAILABLE";

export const ADMIN_API_UNAVAILABLE_MESSAGE =
    "O sistema está fora do ar no momento. Tente novamente em alguns minutos.";

/** Resposta do proxy que indica servidor fora do ar, e não credencial errada. */
export function isAdminApiUnavailable(status: number): boolean {
    return status >= 500;
}
