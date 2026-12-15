import "server-only";

import {createHash, randomBytes} from "node:crypto";

import {siteUrl} from "@/lib/site-url";

/**
 * Login do candidato com Google pelo servidor do site: "authorization code" com PKCE, `state` e `nonce`.
 * O secret só existe aqui (variável de ambiente); o navegador vê apenas o redirecionamento.
 * Quem confere o ID token (assinatura, audiência, e-mail verificado e nonce) é o gesint-backend.
 */

export const OAUTH_COOKIE = "gesint_vagas_oauth";
export const OAUTH_COOKIE_PATH = "/api/vagas/google";
const AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const DEFAULT_RETURN = "/vagas/minhas-candidaturas";

/** O que fica no cookie entre a ida ao Google e a volta (10 minutos, `httpOnly`, só na rota do Google). */
export type OAuthAttempt = {state: string; verifier: string; nonce: string; next: string};

export function googleConfigured(): boolean {
    return Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() && process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim());
}

function redirectUri(): string {
    return siteUrl("/api/vagas/google/callback");
}

function random(): string {
    return randomBytes(32).toString("base64url");
}

export function newAttempt(next: string | null): OAuthAttempt {
    return {state: random(), verifier: random(), nonce: random(), next: safeReturnPath(next)};
}

export function encodeAttempt(attempt: OAuthAttempt): string {
    return Buffer.from(JSON.stringify(attempt)).toString("base64url");
}

export function decodeAttempt(raw: string | undefined): OAuthAttempt | null {
    if (!raw) return null;
    try {
        const value = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<OAuthAttempt>;
        if (!value.state || !value.verifier || !value.nonce) return null;
        return {state: value.state, verifier: value.verifier, nonce: value.nonce, next: safeReturnPath(value.next ?? null)};
    } catch {
        return null;
    }
}

export function authorizationUrl(attempt: OAuthAttempt): string {
    const url = new URL(AUTHORIZE_URL);
    url.searchParams.set("client_id", process.env.GOOGLE_OAUTH_CLIENT_ID!.trim());
    url.searchParams.set("redirect_uri", redirectUri());
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email profile");
    url.searchParams.set("state", attempt.state);
    url.searchParams.set("nonce", attempt.nonce);
    url.searchParams.set("code_challenge", createHash("sha256").update(attempt.verifier).digest("base64url"));
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set("prompt", "select_account");
    return url.toString();
}

/** Troca o código pelo ID token. `null` quando o Google recusa (código vencido, reaproveitado, etc.). */
export async function exchangeCode(code: string, verifier: string): Promise<string | null> {
    const body = new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET!.trim(),
        redirect_uri: redirectUri(),
        grant_type: "authorization_code",
        code_verifier: verifier,
    });
    try {
        const response = await fetch(TOKEN_URL, {
            method: "POST",
            headers: {"Content-Type": "application/x-www-form-urlencoded", Accept: "application/json"},
            body,
            cache: "no-store",
        });
        if (!response.ok) {
            console.error("[vagas] google token", response.status);
            return null;
        }
        const payload = (await response.json()) as {id_token?: string};
        return payload.id_token ?? null;
    } catch (error) {
        console.error("[vagas] google token", error instanceof Error ? error.message : "falha");
        return null;
    }
}

/**
 * Para onde voltar depois do login: só páginas do Portal de Vagas deste site. Qualquer outra coisa (outro
 * domínio, `//`, `\`, protocolo) cai na lista de candidaturas — evita redirecionamento aberto.
 */
export function safeReturnPath(raw: string | null | undefined): string {
    if (!raw || raw.length > 300) return DEFAULT_RETURN;
    if (!/^\/vagas(\/[a-z0-9-]+)*(#candidatar)?$/.test(raw)) return DEFAULT_RETURN;
    return raw;
}
