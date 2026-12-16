import {confirmSignup} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign, signedIn} from "@/server/job-board/sign-in";

/** Confirma o código do e-mail: cria a conta e já entra. */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {email, code, voltar} = await readFields(request, ["email", "code", "voltar"] as const);
    try {
        return await signedIn(await confirmSignup(email, code), voltar);
    } catch (error) {
        return accountError(error);
    }
}
