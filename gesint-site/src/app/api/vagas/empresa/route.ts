import {NextResponse} from "next/server";

import {siteUrl} from "@/lib/site-url";
import {createHandoff, readTalentSession} from "@/server/job-board/account";
import {companySignInPath, safeCompany, safeCompanyDestination} from "@/server/job-board/google";
import {isSameOrigin} from "@/server/request";

/**
 * Leva o login ao portal de uma empresa: pede ao backend um código de uso único (60 s) e devolve o candidato ao
 * portal dela. Só por POST do próprio site, depois de a pessoa confirmar a empresa: um link de outro site não
 * consegue entregar o nome e o e-mail de quem navega a uma empresa qualquer.
 */
export async function POST(request: Request) {
    if (!request.headers.get("origin") || !isSameOrigin(request)) {
        return NextResponse.json({message: "Origem não permitida."}, {status: 403});
    }
    const form = await request.formData().catch(() => null);
    const company = safeCompany(form?.get("empresa")?.toString());
    if (!company) return NextResponse.redirect(siteUrl("/vagas"), 303);
    const destination = safeCompanyDestination(form?.get("destino")?.toString());
    const signIn = companySignInPath(company, destination);

    const session = await readTalentSession();
    if (!session) return NextResponse.redirect(siteUrl(signIn), 303);
    try {
        const redirectUrl = await createHandoff(session, company, destination);
        if (!redirectUrl) return NextResponse.redirect(siteUrl(signIn), 303);
        // O backend monta o endereço com o domínio conhecido da empresa; aqui só confere a forma.
        const target = new URL(redirectUrl);
        if (!/^https?:$/.test(target.protocol) || target.pathname !== "/careers/portal/retorno") {
            throw new Error("endereço de volta inesperado");
        }
        const response = NextResponse.redirect(target, 303);
        response.headers.set("Referrer-Policy", "no-referrer");
        return response;
    } catch (error) {
        console.error("[vagas] login na empresa", error instanceof Error ? error.message : "falha");
        return NextResponse.redirect(siteUrl(`${signIn}&erro=empresa`), 303);
    }
}
