"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AUTH_CLIENT_MESSAGES, AUTH_MESSAGES } from "@/modules/root/exceptions/auth.messages";
import { markSessionActivity } from "@/shared/auth/session-activity";
import { Button } from "@/shared/components/ui/Button";
import { FormInput } from "@/shared/components/ui/FormInput";
import { InputCheckbox, InputPassword } from "@/shared/components/ui/input/index";
import { resolveTenantSlugFromHostname } from "@/shared/lib/tenant";
import { applyDocumentTheme, resolveThemePreference } from "@/shared/lib/theme-preference";

export function LoginForm({ initialUsername = "" }: { initialUsername?: string }) {
    const router = useRouter();
    const { data: session, status } = useSession();
    const [tenantSlugHint, setTenantSlugHint] = useState<string | null>(null);
    const [username, setUsername] = useState(initialUsername);
    const [password, setPassword] = useState("");
    const [remember, setRemember] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        setTenantSlugHint(resolveTenantSlugFromHostname());
    }, []);

    // Cookies Auth.js ficam em AUTH_URL (localhost). Sessão comercial (ex.: posto-sjb)
    // sobra ao abrir localhost — limpa só se o slug NÃO for o tenant sintético de dev.
    useEffect(() => {
        if (status !== "authenticated") {
            return;
        }
        const hostSlug = resolveTenantSlugFromHostname();
        const sessionSlug = session?.tenantSlug?.trim() || null;
        const devPublicSlug = (process.env.NEXT_PUBLIC_DEV_TENANT_SLUG ?? "dev-public").trim();
        if (!hostSlug && sessionSlug && sessionSlug !== devPublicSlug) {
            void signOut({ redirect: false });
        }
    }, [session?.tenantSlug, status]);

    async function handleSubmit(e: React.SubmitEvent) {
        e.preventDefault();
        setLoading(true);
        const login = username.trim();
        const tenantSlug = resolveTenantSlugFromHostname();
        try {
            // Login no servidor (authorize do Auth.js): os tokens ficam só no cookie httpOnly da sessão e o navegador
            // nunca vê o refresh token (S11). O authorize devolve o código do backend em result.code.
            const result = await signIn("credentials", {
                username: login,
                password,
                tenantSlug: tenantSlug ?? "",
                rememberMe: String(remember),
                redirect: false,
            });
            if (result?.error) {
                const code = result.code ?? "AUTH_INVALID_CREDENTIALS";
                if (code === "AUTH_API_UNAVAILABLE") {
                    toast.error(AUTH_CLIENT_MESSAGES.AUTH_API_UNAVAILABLE);
                } else if (code === "AUTH_TOO_MANY_REQUESTS") {
                    toast.error(AUTH_MESSAGES.AUTH_TOO_MANY_REQUESTS);
                } else if (code === "AUTH_NO_ACTIVE_SYSTEM" || (tenantSlug && code !== "AUTH_INVALID_CREDENTIALS")) {
                    toast.error(
                        "Não foi possível acessar o sistema. Entre em contato com seu departamento administrativo",
                    );
                } else {
                    toast.error("Usuário ou senha inválidos");
                }
                setLoading(false);
                return;
            }
            // Sessão nova começa ativa: sem isso a inatividade da sessão anterior derrubaria o login.
            markSessionActivity();
            toast.success("Bem-vindo ao Gesint");
            applyDocumentTheme(resolveThemePreference());
            // Mantém loading no botão; AppBootstrap cobre até sair de /login.
            router.replace("/dashboard");
        } catch {
            toast.error(AUTH_CLIENT_MESSAGES.AUTH_API_UNAVAILABLE);
            setLoading(false);
        }
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="login-form"
            noValidate
        >
            <FormInput
                label="Usuário ou e-mail"
                type="text"
                autoComplete="username"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="gesint-field--login"
                wrapperClassName="login-field"
            />
            <InputPassword
                label="Senha"
                autoComplete="current-password"
                autoFocus={initialUsername.trim().length > 0}
                value={password}
                onValueChange={setPassword}
                required
                className="gesint-field--login"
                wrapperClassName="login-field"
            />
            <div className="login-form__meta">
                <InputCheckbox
                    checked={remember}
                    onCheckedChange={setRemember}
                    label="Lembrar de mim"
                    size="sm"
                    className="login-remember"
                />
                <Link href="/esqueci-senha" className="login-forgot">
                    Esqueceu sua senha?
                </Link>
            </div>
            <Button type="submit" className="gesint-btn--block login-submit mt-1" loading={loading}>
                Entrar
            </Button>
            <div className="login-form__divider" aria-hidden="true">
                <span>ou</span>
            </div>
            <p className="login-form__alt">
                Primeiro acesso?{" "}
                <Link href="/definir-senha" className="login-forgot">
                    Definir senha
                </Link>
            </p>
            {process.env.NODE_ENV === "development" && (
                <p className="login-dev-hint">
                    {tenantSlugHint
                        ? `Tenant: ${tenantSlugHint} — use o usuário provisionado no Admin`
                        : "Platform: use as credenciais do .env (admin)"}
                </p>
            )}
        </form>
    );
}
