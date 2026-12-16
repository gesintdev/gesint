import "server-only";

import {NextResponse} from "next/server";

import {PortalApiError, portalFetchRaw} from "@/server/collaborator-portal/backend";
import {links} from "@/lib/links";

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Repassa um arquivo do backend ao navegador como download. É um link comum (não `fetch`), então sessão
 * encerrada volta para a entrada e outro erro mostra uma página simples em vez de JSON.
 */
export async function portalDownload(request: Request, id: string, backendPath: (id: string) => string): Promise<Response> {
    if (!UUID.test(id)) return new NextResponse("Documento não encontrado.", {status: 404});
    try {
        const response = await portalFetchRaw(backendPath(id), {});
        const headers = new Headers({"Cache-Control": "private, no-store"});
        for (const name of ["content-type", "content-disposition", "content-length"]) {
            const value = response.headers.get(name);
            if (value) headers.set(name, value);
        }
        return new Response(response.body, {status: 200, headers});
    } catch (error) {
        if (error instanceof PortalApiError && error.status === 401) {
            return NextResponse.redirect(new URL(links.collaboratorLogin, request.url));
        }
        const message = error instanceof PortalApiError ? error.message : "Não foi possível baixar o documento agora.";
        const status = error instanceof PortalApiError ? error.status : 503;
        return new NextResponse(message, {status, headers: {"Content-Type": "text/plain; charset=utf-8"}});
    }
}
