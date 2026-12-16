import {NextResponse} from "next/server";

import {resendSignupCode} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign, targetCompany} from "@/server/job-board/sign-in";

/** Novo código para o cadastro pendente (o anterior deixa de valer). */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {email, target} = await readFields(request, ["email"] as const);
    try {
        await resendSignupCode(email, targetCompany(target));
        return NextResponse.json({ok: true}, {status: 202});
    } catch (error) {
        return accountError(error);
    }
}
