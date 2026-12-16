import {NextResponse} from "next/server";

import {startSignup} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign} from "@/server/job-board/sign-in";

/** Pede a conta: o código vai para o e-mail. A conta só nasce na confirmação. */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {fullName, email, password} = await readFields(request, ["fullName", "email", "password"] as const);
    try {
        await startSignup(fullName, email, password);
        return NextResponse.json({ok: true}, {status: 202});
    } catch (error) {
        return accountError(error);
    }
}
