import "server-only";

import {isEmail, maskPhone, digitsOnly} from "@/lib/fields";
import {contactInbox, sendPlatformMail} from "@/server/platform-mail";
const TEAM_SIZES = ["Até 20 colaboradores", "21 a 50", "51 a 200", "201 a 500", "Mais de 500"];
const INTERESTS = ["Departamento pessoal", "Recursos humanos", "Gestão de ponto", "DP e RH", "Ainda estou conhecendo"];

const recentHits = new Map<string, number[]>();

export class ContactError extends Error {
    constructor(message: string, readonly status: number) {
        super(message);
    }
}

export type ContactMessage = {
    name: string;
    company: string;
    email: string;
    phone: string;
    teamSize: string;
    interest: string;
    message: string;
};

export function parseContactBody(body: unknown, ip: string): ContactMessage {
    if (!body || typeof body !== "object") {
        throw new ContactError("Preencha os campos para enviar.", 400);
    }
    const record = body as Record<string, unknown>;
    if (typeof record.website === "string" && record.website.trim()) {
        throw new ContactError("ok", 204);
    }
    enforceRate(ip);

    const name = line(record.name, 120);
    const company = line(record.company, 160);
    const email = line(record.email, 200).toLowerCase();
    const phone = line(record.phone, 40);
    const teamSize = line(record.teamSize, 80);
    const interest = line(record.interest, 80);
    const message = text(record.message, 4000);

    if (name.length < 2) throw new ContactError("Informe seu nome.", 400);
    if (!isEmail(email)) throw new ContactError("Informe um e-mail válido.", 400);
    const phoneDigits = digitsOnly(phone);
    if (phoneDigits && (phoneDigits.length < 10 || phoneDigits.length > 11)) {
        throw new ContactError("Informe um telefone com DDD.", 400);
    }
    const formattedPhone = phoneDigits ? maskPhone(phoneDigits) : "";
    if (teamSize && !TEAM_SIZES.includes(teamSize)) throw new ContactError("Escolha um tamanho de time da lista.", 400);
    if (interest && !INTERESTS.includes(interest)) throw new ContactError("Escolha um interesse da lista.", 400);
    if (message.length < 10) throw new ContactError("Conte um pouco da rotina, com pelo menos algumas palavras.", 400);
    if (record.consent !== true) throw new ContactError("Confirme que podemos entrar em contato sobre esta mensagem.", 400);

    return {name, company, email, phone: formattedPhone, teamSize, interest, message};
}

export async function deliverContact(input: ContactMessage): Promise<void> {
    const sent = await sendPlatformMail({
        to: contactInbox(),
        replyTo: input.email,
        subject: `Contato pelo site: ${input.name}`.slice(0, 180),
        text: [
            "Nova mensagem pelo formulário Fale com a Gesint.",
            "",
            `Nome: ${input.name}`,
            `Empresa: ${input.company || "—"}`,
            `E-mail: ${input.email}`,
            `Telefone: ${input.phone || "—"}`,
            `Tamanho do time: ${input.teamSize || "—"}`,
            `Interesse: ${input.interest || "—"}`,
            "",
            input.message,
        ].join("\n"),
    }).catch((error: unknown) => {
        console.error("[contact] smtp", error instanceof Error ? error.message : "falha");
        return false;
    });
    if (!sent) {
        throw new ContactError("Não foi possível enviar agora. Tente de novo em instantes.", 503);
    }
}

function enforceRate(ip: string): void {
    const now = Date.now();
    const windowMs = 10 * 60 * 1000;
    const hits = (recentHits.get(ip) ?? []).filter((at) => now - at < windowMs);
    if (hits.length >= 5) {
        throw new ContactError("Muitas mensagens em pouco tempo. Aguarde alguns minutos e tente de novo.", 429);
    }
    hits.push(now);
    recentHits.set(ip, hits);
}

function line(value: unknown, max: number): string {
    if (typeof value !== "string") return "";
    return value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function text(value: unknown, max: number): string {
    if (typeof value !== "string") return "";
    return value.replace(/\r\n/g, "\n").trim().slice(0, max);
}
