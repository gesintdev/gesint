import { LoginForm } from "@/app/(auth)/login/LoginForm";
import { LoginHeading } from "@/shared/components/auth/LoginShell";

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ email?: string | string[] }>;
}) {
    const params = await searchParams;
    const raw = Array.isArray(params.email) ? params.email[0] : params.email;
    const initialUsername = raw?.trim() ?? "";

    return (
        <>
            <LoginHeading
                title="Bem-vindo de volta"
                subtitle="Entre com seu usuário ou e-mail para acessar o sistema."
            />
            <LoginForm initialUsername={initialUsername} />
        </>
    );
}
