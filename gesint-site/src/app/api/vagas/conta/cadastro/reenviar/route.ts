import {NextResponse} from "next/server";

import {resendSignupCode} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign} from "@/server/job-board/sign-in";

export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {email} = await readFields(request, ["email"] as const);
    try {
        await resendSignupCode(email);
        return NextResponse.json({ok: true}, {status: 202});
    } catch (error) {
        return accountError(error);
    }
}
