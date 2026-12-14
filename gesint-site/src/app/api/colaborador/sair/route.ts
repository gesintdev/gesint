import {NextResponse} from "next/server";

import {clearPortalSession, portalFetch} from "@/server/collaborator-portal/backend";

/** Sair: revoga a sessão do aparelho no backend e apaga os cookies, mesmo se o backend não responder. */
export async function POST() {
    try {
        await portalFetch<void>("/api/v1/collaborator-portal/auth/logout", {method: "POST"});
    } catch {
        // sessão já encerrada ou backend fora: os cookies saem de qualquer forma
    }
    await clearPortalSession();
    return new NextResponse(null, {status: 204});
}
