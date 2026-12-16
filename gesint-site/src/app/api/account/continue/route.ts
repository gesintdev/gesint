import {NextResponse} from "next/server";

import {readTalentSession} from "@/server/job-board/account";
import {accountError, destinationAfterSignIn, readFields, rejectForeign} from "@/server/job-board/sign-in";

/**
 * "Continuar como ..." com a conta que já está aberta no site. Só por `fetch` do próprio site: outra página não
 * consegue levar a sessão de quem navega para uma empresa sem o clique dele.
 */
export async function POST(request: Request) {
    const foreign = rejectForeign(request);
    if (foreign) return foreign;
    const session = await readTalentSession();
    if (!session) return NextResponse.json({message: "Sua sessão terminou. Entre de novo."}, {status: 401});
    const {target} = await readFields(request, [] as const);
    try {
        return NextResponse.json({redirect: await destinationAfterSignIn(session, target)});
    } catch (error) {
        return accountError(error);
    }
}
