import "server-only";

import {randomBytes, scrypt as scryptCallback, timingSafeEqual} from "node:crypto";
import {promisify} from "node:util";

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;

export async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString("base64url");
    const hash = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
    return `scrypt$${salt}$${hash.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
    const [algo, salt, encoded] = stored.split("$");
    if (algo !== "scrypt" || !salt || !encoded) return false;
    const expected = Buffer.from(encoded, "base64url");
    const actual = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
    if (actual.length !== expected.length) return false;
    return timingSafeEqual(actual, expected);
}
