import {NextResponse} from "next/server";

import {readJson} from "@/server/http";
import {portalFailure, portalFetch, storePortalSession} from "@/server/collaborator-portal/backend";
import {deviceLabel} from "@/server/collaborator-portal/device";
import type {PortalTokenResponse} from "@/server/collaborator-portal/tokens";

type Body = {companyCode?: unknown; cpf?: unknown; pin?: unknown};

/** Login do dia a dia: código da empresa + CPF + PIN. A sessão fica em cookies httpOnly. */
export async function POST(request: Request) {
    const body = ((await readJson(request)) ?? {}) as Body;
    const companyCode = String(body.companyCode ?? "");
    if (!/^\d{9}$/.test(companyCode)) return NextResponse.json({message: "Informe o código da empresa."}, {status: 400});
    try {
        const tokens = await portalFetch<PortalTokenResponse>("/api/v1/public/collaborator-portal/auth/login", {
            method: "POST",
            anonymous: true,
            tenant: companyCode,
            body: {cpf: String(body.cpf ?? ""), pin: String(body.pin ?? ""), deviceLabel: await deviceLabel()},
        });
        await storePortalSession(tokens);
        return NextResponse.json({name: tokens.collaboratorName});
    } catch (error) {
        return portalFailure(error);
    }
}
