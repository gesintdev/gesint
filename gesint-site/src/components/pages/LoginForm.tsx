"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useState, type FormEvent} from "react";

import {Checkbox, FormNotice, rejectInvalidForm, ShowcaseForm, TextField} from "@/components/forms";
import {Button} from "@/components/ui";
import {links} from "@/lib/links";

async function postHub(path: string, body: unknown): Promise<string | null> {
    let response: Response;
    try {
        response = await fetch(path, {
            method: "POST",
            headers: {"Content-Type": "application/json", Accept: "application/json"},
            body: JSON.stringify(body),
        });
    } catch {
        return "Não foi possível acessar o cadastro agora. Tente de novo em instantes.";
    }
    if (response.ok) return null;
    try {
        const payload = (await response.json()) as {message?: string};
        if (payload.message) return payload.message;
    } catch {
        // resposta sem JSON
    }
    return "Não foi possível concluir agora. Tente de novo.";
}

/** Login do hub. A senha daqui não é a senha do ERP. */
export function LoginForm() {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [remember, setRemember] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    async function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (rejectInvalidForm(event)) return;
        setError(null);
        setPending(true);
        const message = await postHub("/api/hub/login", {email, password, remember});
        if (message) {
            setError(message);
            setPending(false);
            return;
        }
        router.replace(links.hub);
        router.refresh();
    }

    return (
        <form method="post" noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
            <TextField
                label="E-mail"
                type="email"
                name="email"
                placeholder="voce@suaempresa.com.br"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
            />
            <TextField
                label="Senha do site"
                type="password"
                name="senha"
                placeholder="Sua senha"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                hint={
                    <Link href={links.forgotPassword} className="text-[13px] text-brand hover:text-brand-hover">
                        Esqueceu a senha?
                    </Link>
                }
            />
            <Checkbox
                label="Manter conectado neste dispositivo"
                name="lembrar"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
            />
            <Button type="submit" className="mt-1 w-full" disabled={pending}>
                {pending ? "Entrando..." : "Entrar"}
            </Button>
            <FormNotice show={Boolean(error)} role="alert">{error}</FormNotice>
        </form>
    );
}

/** Cadastro da conta do hub. O e-mail é o mesmo usado nas empresas. */
export function RegisterForm() {
    const router = useRouter();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [passwordConfirm, setPasswordConfirm] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    async function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (rejectInvalidForm(event)) return;
        setError(null);
        setPending(true);
        const message = await postHub("/api/hub/register", {name, email, password, passwordConfirm});
        if (message) {
            setError(message);
            setPending(false);
            return;
        }
        router.replace(links.hub);
        router.refresh();
    }

    return (
        <form method="post" noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
            <TextField
                label="Nome"
                name="nome"
                placeholder="Como podemos te chamar?"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
            />
            <TextField
                label="E-mail"
                type="email"
                name="email"
                placeholder="voce@suaempresa.com.br"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
            />
            <TextField
                label="Senha do site"
                type="password"
                name="senha"
                placeholder="Mínimo de 8 caracteres"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
            />
            <TextField
                label="Confirmar senha"
                type="password"
                name="confirmar"
                placeholder="Repita a senha"
                autoComplete="new-password"
                value={passwordConfirm}
                onChange={(event) => setPasswordConfirm(event.target.value)}
                required
            />
            <Button type="submit" className="mt-1 w-full" disabled={pending}>
                {pending ? "Criando conta..." : "Criar conta"}
            </Button>
            <FormNotice show={Boolean(error)} role="alert">{error}</FormNotice>
        </form>
    );
}

/** Recuperação de senha só visual. */
export function ForgotPasswordForm() {
    return (
        <ShowcaseForm notice="A recuperação de senha pelo site ainda está em desenvolvimento. Fale com o administrador do Gesint na sua empresa.">
            <TextField label="E-mail" type="email" name="email" placeholder="voce@suaempresa.com.br" autoComplete="email" required/>
            <Button type="submit" className="mt-1 w-full">
                Enviar link de recuperação
            </Button>
        </ShowcaseForm>
    );
}
