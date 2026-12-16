import {NextResponse} from "next/server";

import {siteUrl} from "@/lib/site-url";
import {clearedSessionCookie, logoutTalent, readTalentSession} from "@/server/job-board/account";
import {isSameOrigin} from "@/server/request";

/** Sai da conta do candidato: encerra a sessão no backend e apaga o cookie. Só por POST do próprio site. */
export async function POST(request: Request) {
    if (!isSameOrigin(request)) return NextResponse.json({message: "Origem não permitida."}, {status: 403});
    const session = await readTalentSession();
    if (session) await logoutTalent(session);
    const response = NextResponse.redirect(siteUrl("/vagas"), 303);
    response.cookies.set(clearedSessionCookie);
    return response;
}
