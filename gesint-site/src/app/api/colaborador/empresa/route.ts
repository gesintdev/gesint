import {NextResponse, type NextRequest} from "next/server";

import {portalFailure, portalFetch} from "@/server/collaborator-portal/backend";

/** Confere o código da empresa (9 dígitos) e devolve o nome para a tela confirmar. */
export async function GET(request: NextRequest) {
    const code = request.nextUrl.searchParams.get("codigo") ?? "";
    if (!/^\d{9}$/.test(code)) return NextResponse.json({message: "O código da empresa tem 9 números."}, {status: 400});
    try {
        const company = await portalFetch<{companyName: string | null}>("/api/v1/public/collaborator-portal/company", {
            anonymous: true,
            tenant: code,
        });
        // Sem multiempresa (desenvolvimento) o backend não tem nome de empresa.
        return NextResponse.json({name: company.companyName ?? "Sua empresa"});
    } catch (error) {
        return portalFailure(error);
    }
}
