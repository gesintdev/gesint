"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { useEffect, useState } from "react";

import { AUTH_MESSAGES } from "@/modules/root/exceptions/auth.messages";
import { AdminAuthLayout } from "@/shared/components/auth/AdminAuthLayout";
import { AdminInput } from "@/shared/components/ui/admin/AdminField";
import { InputPassword } from "@/shared/components/ui/input/index";
import { ADMIN_API_UNAVAILABLE, ADMIN_API_UNAVAILABLE_MESSAGE } from "@/shared/lib/admin-api-unavailable";

export function LoginPage() {
    const router = useRouter();
    const { status } = useSession();

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (status === "authenticated") {
            router.replace("/clients/list");
        }
    }, [status, router]);

    const handleLogin = async () => {
        if (!username || !password) {
            setError("Preencha usuário e senha.");
            return;
        }
        setLoading(true);
        setError("");
        try {
            // Login no servidor (authorize do Auth.js): o navegador nunca recebe o refresh token (S11).
            const result = await signIn("credentials", {
                username: username.trim(),
                password,
                redirect: false,
            });
            if (result?.error) {
                setError(
                    result.code === ADMIN_API_UNAVAILABLE
                        ? ADMIN_API_UNAVAILABLE_MESSAGE
                        : result.code === "AUTH_TOO_MANY_REQUESTS"
                          ? AUTH_MESSAGES.AUTH_TOO_MANY_REQUESTS
                          : "Usuário ou senha inválidos.",
                );
                return;
            }
            router.replace("/clients/list");
            router.refresh();
        } catch {
            // Sem resposta do próprio servidor do Admin (rede ou servidor parado).
            setError(ADMIN_API_UNAVAILABLE_MESSAGE);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AdminAuthLayout
            title="Entrar na plataforma"
            subtitle="Acesso restrito a usuários autorizados"
        >
            <AdminInput
                label="Usuário ou e-mail"
                value={username}
                onChange={setUsername}
                placeholder="usuario@empresa.com.br"
            />
            <InputPassword
                label="Senha"
                value={password}
                onValueChange={setPassword}
                autoComplete="current-password"
                placeholder="••••••••"
                required
            />

            {error ? <div className="ga-callout-error">{error}</div> : null}

            <div className="ga-auth-links">
                <Link href="/esqueci-senha">Esqueceu sua senha?</Link>
                <Link href="/definir-senha">Definir senha</Link>
            </div>

            <button
                type="button"
                className="ga-auth-submit"
                onClick={() => void handleLogin()}
                disabled={loading || status === "loading"}
            >
                {loading ? "Autenticando..." : "Entrar"}
            </button>
        </AdminAuthLayout>
    );
}
