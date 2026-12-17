import { NextResponse } from "next/server";

import { readServerSessionToken } from "@/auth/server-session-token";
import { serverApiPost } from "@/shared/lib/server-api";
import { buildTenantRequestHeaders } from "@/shared/lib/tenant";

/**
 * Confere no backend se a sessão ainda vale (logout em outro lugar, "Redefinir acesso", FORCE_LOGOUT). Roda no
 * servidor para o refresh token não passar pelo navegador (S11). Responde com o status e o código do backend.
 */
export async function POST(request: Request) {
    const token = await readServerSessionToken(request);
    const refreshToken = token?.refreshToken;
    if (!refreshToken) {
        // Sem cookie de sessão: quem decide sair é o SessionGate, pela própria sessão.
        return new NextResponse(null, { status: 204 });
    }
    try {
        const result = await serverApiPost(
            "/api/v1/auth/session-check",
            { refreshToken },
            buildTenantRequestHeaders(token.tenantSlug),
        );
        if (result.ok) {
            return new NextResponse(null, { status: 204 });
        }
        return new NextResponse(result.text || null, {
            status: result.status,
            headers: { "Content-Type": "application/json" },
        });
    } catch {
        // API fora do ar é transitório: não derruba a sessão.
        return NextResponse.json({ code: "AUTH_API_UNAVAILABLE" }, { status: 503 });
    }
}
