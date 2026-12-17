import { NextResponse } from "next/server";

import { readServerSessionToken } from "@/auth/server-session-token";
import { serverApiPost } from "@/shared/lib/server-api";
import { buildTenantRequestHeaders } from "@/shared/lib/tenant";

/**
 * Revoga no backend o refresh token da sessão antes de apagar o cookie. Roda no servidor para o refresh token não
 * passar pelo navegador (S11). Melhor esforço: sempre 204.
 */
export async function POST(request: Request) {
    const token = await readServerSessionToken(request);
    const refreshToken = token?.refreshToken;
    if (refreshToken) {
        try {
            await serverApiPost(
                "/api/v1/auth/logout",
                { refreshToken },
                buildTenantRequestHeaders(token.tenantSlug),
            );
        } catch {
            // API fora: o cookie sai do mesmo jeito e o token vence sozinho.
        }
    }
    return new NextResponse(null, { status: 204 });
}
