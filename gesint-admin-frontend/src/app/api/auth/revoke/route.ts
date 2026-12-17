import { NextResponse } from "next/server";

import { readServerSessionToken } from "@/auth/server-session-token";
import { doRequest } from "@/shared/lib/api.client";

/**
 * Revoga na Admin API o refresh token da sessão antes de apagar o cookie: sem isso ele continuaria renovando a
 * sessão até vencer. Roda no servidor para o refresh token não passar pelo navegador (S11). Melhor esforço: 204.
 */
export async function POST(request: Request) {
    const token = await readServerSessionToken(request);
    const refreshToken = token?.refreshToken;
    if (refreshToken) {
        try {
            await doRequest("/api/v1/auth/logout", {
                method: "POST",
                body: { refreshToken },
                skipAuth: true,
                skipAuthRetry: true,
                responseType: "void",
            });
        } catch {
            // API fora: o cookie sai do mesmo jeito e o token vence sozinho.
        }
    }
    return new NextResponse(null, { status: 204 });
}
