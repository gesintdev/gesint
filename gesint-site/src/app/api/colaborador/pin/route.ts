import {NextResponse} from "next/server";

import {readJson} from "@/server/http";
import {portalFailure, portalFetch} from "@/server/collaborator-portal/backend";

type Body = {currentPin?: unknown; newPin?: unknown};

/** Trocar o PIN: o backend confere o atual e desconecta os outros aparelhos. */
export async function PUT(request: Request) {
    const body = ((await readJson(request)) ?? {}) as Body;
    try {
        await portalFetch("/api/v1/collaborator-portal/me/pin", {
            method: "PUT",
            body: {currentPin: String(body.currentPin ?? ""), newPin: String(body.newPin ?? "")},
        });
        return new NextResponse(null, {status: 204});
    } catch (error) {
        return portalFailure(error);
    }
}
