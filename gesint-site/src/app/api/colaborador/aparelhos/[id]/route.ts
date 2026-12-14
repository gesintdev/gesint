import {NextResponse} from "next/server";

import {portalFailure, portalFetch} from "@/server/collaborator-portal/backend";

const UUID = /^[0-9a-f-]{36}$/i;

/** Desconectar outro aparelho do colaborador. */
export async function DELETE(_request: Request, {params}: RouteContext<"/api/colaborador/aparelhos/[id]">) {
    const {id} = await params;
    if (!UUID.test(id)) return NextResponse.json({message: "Aparelho não encontrado."}, {status: 404});
    try {
        await portalFetch(`/api/v1/collaborator-portal/me/sessions/${id}`, {method: "DELETE"});
        return new NextResponse(null, {status: 204});
    } catch (error) {
        return portalFailure(error);
    }
}
