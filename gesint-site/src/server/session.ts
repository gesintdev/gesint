import "server-only";

import {createHmac, timingSafeEqual} from "node:crypto";

import {cookies} from "next/headers";
import {connection} from "next/server";

const COOKIE = "gesint_hub_session";
const REMEMBER_SECONDS = 60 * 60 * 24 * 30;
const SESSION_SECONDS = 60 * 60 * 12;
const DEV_SECRET = "gesint-site-dev-session-secret-not-for-production";

type Payload = {sub: string; exp: number};

function secret(): string {
    const value = process.env.SITE_SESSION_SECRET?.trim() ?? "";
    if (value.length >= 32) return value;
    if (process.env.NODE_ENV === "production") {
        throw new Error("SITE_SESSION_SECRET ausente");
    }
    return DEV_SECRET;
}

function sign(payload: Payload): string {
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = createHmac("sha256", secret()).update(body).digest("base64url");
    return `${body}.${signature}`;
}

function verify(token: string): string | null {
    const dot = token.lastIndexOf(".");
    if (dot <= 0) return null;
    const body = token.slice(0, dot);
    const signature = token.slice(dot + 1);
    const expected = createHmac("sha256", secret()).update(body).digest("base64url");
    const actualBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) {
        return null;
    }
    try {
        const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<Payload>;
        if (!payload.sub || typeof payload.exp !== "number") return null;
        if (payload.exp < Math.floor(Date.now() / 1000)) return null;
        return payload.sub;
    } catch {
        return null;
    }
}

export async function readSessionUserId(): Promise<string | null> {
    await connection();
    const jar = await cookies();
    const token = jar.get(COOKIE)?.value;
    if (!token) return null;
    return verify(token);
}

export async function setSessionCookie(userId: string, remember: boolean): Promise<void> {
    const maxAge = remember ? REMEMBER_SECONDS : SESSION_SECONDS;
    const token = sign({sub: userId, exp: Math.floor(Date.now() / 1000) + maxAge});
    const jar = await cookies();
    jar.set({
        name: COOKIE,
        value: token,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        ...(remember ? {maxAge} : {}),
    });
}

export async function clearSessionCookie(): Promise<void> {
    const jar = await cookies();
    jar.delete(COOKIE);
}
