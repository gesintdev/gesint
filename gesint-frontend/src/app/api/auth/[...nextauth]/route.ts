import type { NextRequest } from "next/server";

import { handlers } from "@/auth";
import { applySessionPersistence, readRememberMe } from "@/auth/session-persistence";
import { runWithSessionWrite } from "@/auth/session-write-context";

/**
 * Só aqui (e nas Server Actions do Auth.js) o `Set-Cookie` da rotação chega ao browser.
 * O jwt callback usa esse marcador para não rotacionar o refresh token em render RSC.
 * A validade do cookie segue o "Lembrar de mim" (ver session-persistence).
 */
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
    const remember = await readRememberMe(request);
    const response = await runWithSessionWrite(() => handlers.GET(request));
    return applySessionPersistence(request, response, remember);
}

export async function POST(request: NextRequest) {
    const remember = await readRememberMe(request);
    const response = await runWithSessionWrite(() => handlers.POST(request));
    return applySessionPersistence(request, response, remember);
}
