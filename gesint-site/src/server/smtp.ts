import net from "node:net";
import tls from "node:tls";

const TIMEOUT_MS = 15_000;

export type OutboundMail = {
    host: string;
    port: number;
    security: "STARTTLS" | "SSL" | "NONE";
    username: string;
    password: string;
    fromAddress: string;
    fromName: string | null;
    to: string;
    replyTo: string | null;
    subject: string;
    text: string;
};

type SmtpResponse = {code: number; text: string};
type MailSocket = net.Socket | tls.TLSSocket;

/** Cliente SMTP minimo para a conta da plataforma. Sem dependencia nova. */
export function sendSmtp(mail: OutboundMail): Promise<void> {
    return new Promise((resolve, reject) => {
        const fail = (error: unknown) => reject(error instanceof Error ? error : new Error("Falha SMTP"));
        const socket: MailSocket = mail.security === "SSL"
            ? tls.connect({host: mail.host, port: mail.port, servername: mail.host})
            : net.connect({host: mail.host, port: mail.port});

        socket.setTimeout(TIMEOUT_MS);
        socket.once("timeout", () => {
            socket.destroy();
            fail(new Error("SMTP timeout"));
        });

        const ready = mail.security === "SSL" ? "secureConnect" : "connect";
        socket.once(ready, () => {
            deliver(socket, mail).then(() => {
                socket.end();
                resolve();
            }).catch((error: unknown) => {
                socket.destroy();
                fail(error);
            });
        });
        socket.once("error", fail);
    });
}

async function deliver(initial: MailSocket, mail: OutboundMail): Promise<void> {
    let current = initial;
    let read = openReader(current);
    expect(await read(), [220]);
    await command(current, read, "EHLO gesint.com.br", [250]);

    if (mail.security === "STARTTLS") {
        await command(current, read, "STARTTLS", [220]);
        closeReader(current);
        current = await startTls(initial as net.Socket, mail.host);
        read = openReader(current);
        await command(current, read, "EHLO gesint.com.br", [250]);
    }

    const token = Buffer.from(`\u0000${mail.username}\u0000${mail.password}`, "utf8").toString("base64");
    await command(current, read, `AUTH PLAIN ${token}`, [235]);
    await command(current, read, `MAIL FROM:<${mail.fromAddress}>`, [250]);
    await command(current, read, `RCPT TO:<${mail.to}>`, [250, 251]);
    await command(current, read, "DATA", [354]);
    current.write(`${mime(mail)}\r\n.\r\n`);
    expect(await read(), [250]);
    await command(current, read, "QUIT", [221]);
}

function startTls(socket: net.Socket, host: string): Promise<tls.TLSSocket> {
    return new Promise((resolve, reject) => {
        const secure = tls.connect({socket, servername: host});
        secure.once("secureConnect", () => resolve(secure));
        secure.once("error", reject);
    });
}

const readers = new WeakMap<MailSocket, {onData: (chunk: Buffer) => void}>();

function openReader(socket: MailSocket): () => Promise<SmtpResponse> {
    let buffer = "";
    let notify: (() => void) | null = null;
    const onData = (chunk: Buffer) => {
        buffer += chunk.toString("utf8");
        const pending = notify;
        notify = null;
        pending?.();
    };
    socket.on("data", onData);
    readers.set(socket, {onData});

    return async function readResponse(): Promise<SmtpResponse> {
        const lines: string[] = [];
        for (;;) {
            let breakAt = buffer.indexOf("\n");
            while (breakAt === -1) {
                await new Promise<void>((resolve, reject) => {
                    const timer = setTimeout(() => reject(new Error("SMTP timeout")), TIMEOUT_MS);
                    notify = () => {
                        clearTimeout(timer);
                        resolve();
                    };
                    socket.once("error", (error) => {
                        clearTimeout(timer);
                        reject(error);
                    });
                });
                breakAt = buffer.indexOf("\n");
            }
            const raw = buffer.slice(0, breakAt).replace(/\r$/, "");
            buffer = buffer.slice(breakAt + 1);
            if (!/^\d{3}[ -]/.test(raw)) continue;
            lines.push(raw.slice(4));
            if (raw[3] === " ") return {code: Number(raw.slice(0, 3)), text: lines.join("\n")};
        }
    };
}

function closeReader(socket: MailSocket): void {
    const reader = readers.get(socket);
    if (!reader) return;
    socket.off("data", reader.onData);
    readers.delete(socket);
}

async function command(
    socket: MailSocket,
    read: () => Promise<SmtpResponse>,
    line: string,
    expected: number[],
): Promise<void> {
    socket.write(`${line}\r\n`);
    expect(await read(), expected);
}

function expect(response: SmtpResponse, expected: number[]): void {
    if (!expected.includes(response.code)) {
        const detail = response.text.replace(/[\r\n]+/g, " ").slice(0, 180);
        throw new Error(`SMTP ${response.code} ${detail}`);
    }
}

function mime(mail: OutboundMail): string {
    const from = mail.fromName
        ? `${encodeHeader(mail.fromName)} <${mail.fromAddress}>`
        : mail.fromAddress;
    const body = Buffer.from(mail.text.replace(/\r?\n/g, "\r\n"), "utf8")
        .toString("base64")
        .replace(/(.{76})/g, "$1\r\n");
    const headers = [
        `From: ${from}`,
        `To: ${mail.to}`,
        mail.replyTo ? `Reply-To: ${mail.replyTo}` : "",
        `Subject: ${encodeHeader(mail.subject)}`,
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8",
        "Content-Transfer-Encoding: base64",
    ].filter(Boolean);
    return `${headers.join("\r\n")}\r\n\r\n${body}`;
}

function encodeHeader(value: string): string {
    const single = value.replace(/[\r\n]+/g, " ").trim();
    if (/^[\t\x20-\x7E]*$/.test(single)) return single;
    return `=?UTF-8?B?${Buffer.from(single, "utf8").toString("base64")}?=`;
}
