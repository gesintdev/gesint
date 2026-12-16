import {NextResponse} from "next/server";

import {readJson} from "@/server/http";
import {portalFailure, portalFetch, storePortalSession} from "@/server/collaborator-portal/backend";
import {deviceLabel} from "@/server/collaborator-portal/device";
import type {PortalTokenResponse} from "@/server/collaborator-portal/tokens";

type Body = {companyCode?: unknown; collaboratorCode?: unknown; birthDate?: unknown; pin?: unknown};

/** Primeiro acesso: código do colaborador + data de nascimento confirmam quem é e o PIN é criado. Já entra no portal. */
export async function POST(request: Request) {
    const body = ((await readJson(request)) ?? {}) as Body;
    const companyCode = String(body.companyCode ?? "");
    if (!/^\d{9}$/.test(companyCode)) return NextResponse.json({message: "Informe o código da empresa."}, {status: 400});
    try {
        const tokens = await portalFetch<PortalTokenResponse>("/api/v1/public/collaborator-portal/auth/first-access", {
            method: "POST",
            anonymous: true,
            tenant: companyCode,
            body: {
                collaboratorCode: String(body.collaboratorCode ?? ""),
                birthDate: String(body.birthDate ?? ""),
                pin: String(body.pin ?? ""),
                deviceLabel: await deviceLabel(),
            },
        });
        await storePortalSession(tokens);
        return NextResponse.json({name: tokens.collaboratorName}, {status: 201});
    } catch (error) {
        return portalFailure(error);
    }
}
