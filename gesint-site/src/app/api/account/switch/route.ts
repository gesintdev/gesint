import {NextResponse} from "next/server";

import {clearedSessionCookie, logoutTalent, readTalentSession} from "@/server/job-board/account";
import {rejectForeign} from "@/server/job-board/sign-in";

/** "Usar outra conta": encerra a sessão aberta no site e a tela de login volta ao formulário. */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const session = await readTalentSession();
    if (session) await logoutTalent(session);
    const response = NextResponse.json({ok: true});
    response.cookies.set(clearedSessionCookie);
    return response;
}
