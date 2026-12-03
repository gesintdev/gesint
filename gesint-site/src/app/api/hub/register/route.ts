import {NextResponse} from "next/server";

import {hubFailure, readJson} from "@/server/http";
import {parseRegisterBody, registerHubAccount} from "@/server/hub";
import {setSessionCookie} from "@/server/session";

export async function POST(request: Request) {
    try {
        const input = parseRegisterBody(await readJson(request));
        const user = await registerHubAccount(input);
        await setSessionCookie(user.id, false);
        return NextResponse.json({name: user.name, email: user.email});
    } catch (error) {
        return hubFailure(error);
    }
}
