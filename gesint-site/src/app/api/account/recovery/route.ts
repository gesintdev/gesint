import {NextResponse} from "next/server";

import {forgotPassword} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign, targetCompany} from "@/server/job-board/sign-in";

/** Recuperar a conta: código para nova senha no e-mail (mesma resposta exista ou não a conta). */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {email, target} = await readFields(request, ["email"] as const);
    try {
        await forgotPassword(email, targetCompany(target));
        return NextResponse.json({ok: true}, {status: 202});
    } catch (error) {
        return accountError(error);
    }
}
