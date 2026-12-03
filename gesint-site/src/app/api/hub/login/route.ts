import {NextResponse} from "next/server";

import {hubFailure, readJson} from "@/server/http";
import {authenticateHubAccount, parseLoginBody} from "@/server/hub";
import {setSessionCookie} from "@/server/session";

export async function POST(request: Request) {
    try {
        const input = parseLoginBody(await readJson(request));
        const user = await authenticateHubAccount(input);
        await setSessionCookie(user.id, input.remember);
        return NextResponse.json({name: user.name, email: user.email});
    } catch (error) {
        return hubFailure(error);
    }
}
