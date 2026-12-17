import { NextResponse } from "next/server";

import { readServerSessionToken } from "@/auth/server-session-token";
import { AppException, doRequest } from "@/shared/lib/api.client";

/**
 * Confere na Admin API se a sessão ainda vale (logout em outra aba ou máquina, usuário removido). Roda no servidor
 * para o refresh token não passar pelo navegador (S11). Responde com o status e o código da API.
 */
export async function POST(request: Request) {
    const token = await readServerSessionToken(request);
    const refreshToken = token?.refreshToken;
    if (!refreshToken) {
        // Sem cookie de sessão: quem decide sair é o SessionGate, pela própria sessão.
        return new NextResponse(null, { status: 204 });
    }
    try {
        await doRequest("/api/v1/auth/session-check", {
            method: "POST",
            body: { refreshToken },
            skipAuth: true,
            skipAuthRetry: true,
            responseType: "void",
        });
        return new NextResponse(null, { status: 204 });
    } catch (error) {
        if (error instanceof AppException && error.status < 500) {
            return NextResponse.json({ code: error.code }, { status: error.status });
        }
        // API fora do ar é transitório: não derruba a sessão.
        return NextResponse.json({ code: "ADMIN_API_UNAVAILABLE" }, { status: 503 });
    }
}
