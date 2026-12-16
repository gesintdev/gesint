import {resetPassword} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign, signedIn} from "@/server/job-board/sign-in";

/** Nova senha com o código; as outras sessões caem e esta já entra. */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {email, code, password, target} = await readFields(request, ["email", "code", "password"] as const);
    try {
        return await signedIn(await resetPassword(email, code, password), target);
    } catch (error) {
        return accountError(error);
    }
}
