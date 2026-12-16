import {resetPassword} from "@/server/job-board/account";
import {accountError, readFields, rejectForeign, signedIn} from "@/server/job-board/sign-in";

/** Nova senha com o código do e-mail; as outras sessões são encerradas e esta já entra. */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const {email, code, password, voltar} = await readFields(request, ["email", "code", "password", "voltar"] as const);
    try {
        return await signedIn(await resetPassword(email, code, password), voltar);
    } catch (error) {
        return accountError(error);
    }
}
