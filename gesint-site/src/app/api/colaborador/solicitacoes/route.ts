import {randomUUID} from "node:crypto";

import {NextResponse} from "next/server";

import {readJson} from "@/server/http";
import {portalFailure, portalFetch} from "@/server/collaborator-portal/backend";

/** Marcação que o colaborador quer corrigir. `AUTO`: o backend deduz pela ordem das marcações do dia. */
const SLOTS = {IN: "clockIn", BREAK_START: "breakStart", BREAK_END: "breakEnd", OUT: "clockOut", AUTO: "manualPunchTime"} as const;

type Body = {date?: unknown; time?: unknown; slot?: unknown; reason?: unknown; requestId?: unknown};

/** Pedido de ajuste de ponto: vai para a fila do RH em Gestão de Ponto › Solicitações de ajuste. */
export async function POST(request: Request) {
    const body = ((await readJson(request)) ?? {}) as Body;
    const date = String(body.date ?? "");
    const time = String(body.time ?? "");
    const reason = String(body.reason ?? "").trim();
    const slot = SLOTS[String(body.slot ?? "AUTO") as keyof typeof SLOTS];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || !reason || !slot) {
        return NextResponse.json({message: "Preencha o dia, o horário correto e o motivo."}, {status: 400});
    }
    if (reason.length > 4000) return NextResponse.json({message: "O motivo está muito longo."}, {status: 400});
    const requestId = typeof body.requestId === "string" && /^[\w-]{8,80}$/.test(body.requestId) ? body.requestId : randomUUID();
    try {
        await portalFetch("/api/v1/attendance-records/submissions", {
            method: "POST",
            body: {
                requestType: "TIME_ADJUSTMENT",
                requestDate: date,
                [slot]: time,
                details: reason,
                clientRequestId: requestId,
                submittedAt: new Date().toISOString(),
            },
        });
        return new NextResponse(null, {status: 201});
    } catch (error) {
        return portalFailure(error);
    }
}
