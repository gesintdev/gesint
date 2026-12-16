import { headers } from "next/headers";
import { redirect } from "next/navigation";

/**
 * A antiga página pública de ponto (só com o código do colaborador) foi desligada: o ponto agora é registrado no
 * Portal do Colaborador, no site, com login, PIN, aparelho e as regras de foto e localização da empresa.
 * Quem ainda abre `{empresa}/ponto` vai direto para o portal.
 *
 * Mesmo endereço do backend (`ClientPublicUrl.collaboratorPortalPage`): `www.` + domínio base, ou o site local.
 */
function collaboratorPortalUrl(host: string): string {
    const hostname = host.split(":")[0].trim().toLowerCase();
    if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1") {
        return "http://localhost:3002/colaborador";
    }
    const domain = (
        process.env.NEXT_PUBLIC_TENANT_PRODUCTION_BASE_DOMAIN ||
        process.env.NEXT_PUBLIC_TENANT_BASE_DOMAIN ||
        "gesint.com.br"
    )
        .trim()
        .toLowerCase();
    return `https://www.${domain}/colaborador`;
}

export default async function PontoPage() {
    const requestHeaders = await headers();
    redirect(collaboratorPortalUrl(requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? ""));
}
