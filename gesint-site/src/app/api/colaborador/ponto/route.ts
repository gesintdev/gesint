import {NextResponse} from "next/server";

import {portalFailure, portalFetch} from "@/server/collaborator-portal/backend";

type RecordResponse = {clockIn: string | null; breakStart: string | null; breakEnd: string | null; clockOut: string | null};

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const FIELDS = ["latitude", "longitude", "accuracy"] as const;

/**
 * Registrar o ponto, com a selfie e a localização quando a empresa exige. O horário é o do backend no momento
 * do registro, nunca o relógio do aparelho.
 */
export async function POST(request: Request) {
    let incoming: FormData;
    try {
        incoming = await request.formData();
    } catch {
        return NextResponse.json({message: "Não deu para ler o registro. Tente de novo."}, {status: 400});
    }
    const outgoing = new FormData();
    const photo = incoming.get("photo");
    if (photo instanceof File && photo.size > 0) {
        if (photo.size > MAX_PHOTO_BYTES) return NextResponse.json({message: "A foto ficou grande demais. Tente de novo."}, {status: 400});
        outgoing.set("photo", photo, "selfie-ponto.jpg");
    }
    for (const field of FIELDS) {
        const value = Number(incoming.get(field));
        if (incoming.get(field) !== null && Number.isFinite(value)) outgoing.set(field, String(value));
    }
    try {
        const record = await portalFetch<RecordResponse>("/api/v1/collaborator-portal/attendance/clock", {method: "POST", body: outgoing});
        const punches = [record.clockIn, record.breakStart, record.breakEnd, record.clockOut]
            .filter((value): value is string => Boolean(value))
            .map((value) => value.slice(0, 5));
        return NextResponse.json({punches}, {status: 201});
    } catch (error) {
        return portalFailure(error);
    }
}
