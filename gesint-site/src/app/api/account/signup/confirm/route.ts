import {confirmSignup} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign, signedIn} from "@/server/job-board/sign-in";

/** Confirma o código do e-mail: cria a conta e já entra. */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {email, code, target} = await readFields(request, ["email", "code"] as const);
    try {
        return await signedIn(await confirmSignup(email, code), target);
    } catch (error) {
        return accountError(error);
    }
}
