/**
 * Rotas públicas do Client (sem login). Espelha o `authorized` em auth.ts.
 * `/ponto` também é pública, mas só redireciona para o Portal do Colaborador no servidor: não chega a renderizar.
 */
export function isPublicAppPath(pathname: string | null | undefined): boolean {
    if (!pathname) {
        return false;
    }
    return pathname.startsWith("/careers") || pathname === "/ponto" || pathname.startsWith("/ponto/");
}
