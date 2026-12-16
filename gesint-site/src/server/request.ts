/**
 * Pedido que muda estado (candidatura, sair) só vale vindo do próprio site: uma página de outro domínio não
 * pode agir em nome de quem está navegando. Sem `Origin` (navegação comum ou curl), segue.
 */
export function isSameOrigin(request: Request): boolean {
    const origin = request.headers.get("origin");
    if (!origin) return true;
    try {
        return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host"));
    } catch {
        return false;
    }
}
