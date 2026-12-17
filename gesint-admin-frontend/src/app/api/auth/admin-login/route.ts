import { NextResponse } from "next/server";

import { ADMIN_API_UNAVAILABLE } from "@/shared/lib/admin-api-unavailable";
import { clientIp } from "@/shared/lib/client-ip";

type LoginBody = {
    username?: string;
    password?: string;
};

/**
 * Proxy same-origin do login Admin.
 * O browser só fala com admin.gesint.local (evita cert/CORS da API);
 * o server chama ADMIN_API_INTERNAL_URL (HTTP interno / host LAN).
 *
 * Se a Admin API respondeu (credencial errada, conta bloqueada), devolve a resposta dela como veio.
 * Só quando nenhuma base respondeu, ou todas deram 5xx, responde 503 com {@link ADMIN_API_UNAVAILABLE}:
 * a tela mostra "sistema fora do ar" em vez de "usuário ou senha inválidos".
 */
export async function POST(request: Request) {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
    let body: LoginBody;
    try {
        body = (await request.json()) as LoginBody;
    } catch {
        return NextResponse.json({ message: "JSON inválido" }, { status: 400 });
    }
    const username = body.username?.trim();
    const password = body.password;
    if (!username || !password) {
        return NextResponse.json({ message: "Usuário e senha obrigatórios" }, { status: 400 });
    }

    // IP de quem tenta entrar: o limite de tentativas do backend conta por IP, e sem isso veria so este servidor.
    const clientAddress = clientIp(request.headers);

    const bases = [
        process.env.ADMIN_API_INTERNAL_URL?.trim(),
        process.env.NEXT_PUBLIC_ADMIN_API_URL?.trim(),
    ].filter(Boolean) as string[];

    const errors: string[] = [];
    for (const base of bases) {
        const url = `${base.replace(/\/$/, "")}/api/v1/auth/login`;
        try {
            const response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                    ...(clientAddress ? { "X-Forwarded-For": clientAddress } : {}),
                },
                body: JSON.stringify({ username, password }),
                cache: "no-store",
            });
            const text = await response.text();
            if (response.status >= 500) {
                errors.push(`${url} → HTTP ${response.status}`);
                continue;
            }
            return new NextResponse(text, {
                status: response.status,
                headers: { "Content-Type": "application/json" },
            });
        } catch (error) {
            errors.push(`${url} → ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    console.error("[admin-login proxy] Admin API indisponível:", errors.join(" | "));
    return NextResponse.json(
        { code: ADMIN_API_UNAVAILABLE, message: "Admin API indisponível" },
        { status: 503 },
    );
}
