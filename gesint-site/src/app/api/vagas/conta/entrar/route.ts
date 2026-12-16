import {loginWithPassword} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign, signedIn} from "@/server/job-board/sign-in";

/** Login por e-mail e senha. */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {email, password, voltar} = await readFields(request, ["email", "password", "voltar"] as const);
    try {
        return await signedIn(await loginWithPassword(email, password), voltar);
    } catch (error) {
        return accountError(error);
    }
}
