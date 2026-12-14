import {portalDownload} from "@/server/collaborator-portal/download";

/** Contrato ou documento da admissão do colaborador. */
export async function GET(request: Request, {params}: RouteContext<"/api/colaborador/documentos/arquivos/[id]">) {
    const {id} = await params;
    return portalDownload(request, id, (linkId) => `/api/v1/collaborator-portal/documents/files/${linkId}`);
}
