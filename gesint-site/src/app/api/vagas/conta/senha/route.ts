import {NextResponse} from "next/server";

import {forgotPassword} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign} from "@/server/job-board/sign-in";

/** "Esqueci minha senha": manda o código (mesma resposta exista ou não a conta). */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {email} = await readFields(request, ["email"] as const);
    try {
        await forgotPassword(email);
        return NextResponse.json({ok: true}, {status: 202});
    } catch (error) {
        return accountError(error);
    }
}
