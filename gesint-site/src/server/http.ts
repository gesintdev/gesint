import "server-only";

import {NextResponse} from "next/server";

import {HubError} from "@/server/hub";

export async function readJson(request: Request): Promise<unknown> {
    try {
        return await request.json();
    } catch {
        return null;
    }
}

export function hubFailure(error: unknown): NextResponse {
    if (error instanceof HubError) {
        return NextResponse.json({message: error.message}, {status: error.status});
    }
    console.error("[hub]", error);
    return NextResponse.json(
        {message: "Não foi possível acessar o cadastro agora. Tente de novo em instantes."},
        {status: 503},
    );
}
