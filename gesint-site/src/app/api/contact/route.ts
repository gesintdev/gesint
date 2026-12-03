import {NextResponse} from "next/server";

import {ContactError, deliverContact, parseContactBody} from "@/server/contact";
import {readJson} from "@/server/http";

export async function POST(request: Request) {
    try {
        const input = parseContactBody(await readJson(request), clientIp(request));
        await deliverContact(input);
        return NextResponse.json({ok: true});
    } catch (error) {
        if (error instanceof ContactError) {
            if (error.status === 204) return new NextResponse(null, {status: 204});
            return NextResponse.json({message: error.message}, {status: error.status});
        }
        console.error("[contact]", error instanceof Error ? error.message : "falha");
        return NextResponse.json(
            {message: "Não foi possível enviar agora. Tente de novo em instantes."},
            {status: 503},
        );
    }
}

function clientIp(request: Request): string {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 64) || "desconhecido";
    return request.headers.get("x-real-ip")?.trim().slice(0, 64) || "local";
}
