import "server-only";

import {getPool} from "@/server/db";
import {decryptSecret, encryptionMaterial} from "@/server/secret-box";
import {sendSmtp, type OutboundMail} from "@/server/smtp";

const DEFAULT_INBOX = "gesintdev@gmail.com";

type PlatformSmtp = {
    host: string;
    port: number;
    security: OutboundMail["security"];
    username: string;
    password: string;
    fromAddress: string;
    fromName: string | null;
};

export function contactInbox(): string {
    const configured = process.env.SITE_CONTACT_TO?.trim();
    return configured || DEFAULT_INBOX;
}

/** Conta SMTP gravada no Admin (a mesma que o ERP usa). */
export async function loadPlatformSmtp(): Promise<PlatformSmtp | null> {
    const material = encryptionMaterial();
    if (!material) return null;

    const result = await getPool().query<{
        host: string;
        port: number;
        security: string | null;
        username: string | null;
        password_encrypted: Buffer | null;
        from_address: string | null;
        from_name: string | null;
    }>(
        `SELECT host, port, security, username, password_encrypted, from_address, from_name
         FROM admin.platform_email_settings
         WHERE enabled = TRUE
           AND status <> 'DELETED'
           AND host IS NOT NULL
           AND port IS NOT NULL
         ORDER BY created_at
         LIMIT 1`,
    );
    const row = result.rows[0];
    if (!row?.username || !row.password_encrypted) return null;

    const password = decryptSecret(Buffer.from(row.password_encrypted), material);
    const fromAddress = row.from_address?.trim() || row.username;
    return {
        host: row.host,
        port: row.port,
        security: normalizeSecurity(row.security),
        username: row.username,
        password,
        fromAddress,
        fromName: row.from_name,
    };
}

export async function sendPlatformMail(input: {to: string; replyTo: string; subject: string; text: string}): Promise<boolean> {
    const smtp = await loadPlatformSmtp();
    if (!smtp) return false;
    await sendSmtp({
        host: smtp.host,
        port: smtp.port,
        security: smtp.security,
        username: smtp.username,
        password: smtp.password,
        fromAddress: smtp.fromAddress,
        fromName: smtp.fromName,
        to: input.to,
        replyTo: input.replyTo,
        subject: input.subject,
        text: input.text,
    });
    return true;
}

function normalizeSecurity(value: string | null): OutboundMail["security"] {
    if (value === "SSL" || value === "NONE") return value;
    return "STARTTLS";
}
