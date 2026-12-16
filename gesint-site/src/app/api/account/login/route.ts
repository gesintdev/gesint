import {loginWithPassword} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign, signedIn} from "@/server/job-board/sign-in";

/** Entrar com e-mail e senha da conta Gesint. */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {email, password, target} = await readFields(request, ["email", "password"] as const);
    try {
        return await signedIn(await loginWithPassword(email, password), target);
    } catch (error) {
        return accountError(error);
    }
}
