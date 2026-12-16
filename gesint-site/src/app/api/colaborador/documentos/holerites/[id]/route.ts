import {portalDownload} from "@/server/collaborator-portal/download";

/** PDF do holerite (só de folha fechada; o backend confere que é do colaborador). */
export async function GET(request: Request, {params}: RouteContext<"/api/colaborador/documentos/holerites/[id]">) {
    const {id} = await params;
    return portalDownload(request, id, (payslipId) => `/api/v1/collaborator-portal/documents/payslips/${payslipId}/pdf`);
}
