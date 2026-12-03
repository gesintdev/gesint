import {createDecipheriv, createHash} from "node:crypto";

/**
 * Mesma derivacao do SecretEncryptionService do Admin e do Client:
 * SHA-256 de GESINT_SECRET_ENCRYPTION_KEY, ou de JWT_SECRET se a primeira nao existir.
 * O payload e IV (12) + cifra AES-GCM, com a tag no fim.
 */
export function decryptSecret(payload: Buffer, material: string): string {
    const key = createHash("sha256").update(material, "utf8").digest();
    const iv = payload.subarray(0, 12);
    const sealed = payload.subarray(12);
    const tag = sealed.subarray(sealed.length - 16);
    const data = sealed.subarray(0, sealed.length - 16);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function encryptionMaterial(): string | null {
    const dedicated = process.env.GESINT_SECRET_ENCRYPTION_KEY?.trim();
    if (dedicated) return dedicated;
    const jwt = process.env.JWT_SECRET?.trim();
    return jwt || null;
}
