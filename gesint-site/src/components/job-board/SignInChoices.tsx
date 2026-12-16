import {GoogleSignInButton} from "@/components/job-board/GoogleSignInButton";
import {PasswordSignInForm} from "@/components/job-board/PasswordSignInForm";

/** As duas formas de entrar na conta Gesint: Google ou e-mail e senha (com "Criar conta" e "Esqueci minha senha"). */
export function SignInChoices({returnTo}: {returnTo: string}) {
    return (
        <div className="grid gap-5">
            <GoogleSignInButton returnTo={returnTo} className="w-full"/>
            <OrDivider/>
            <PasswordSignInForm returnTo={returnTo}/>
        </div>
    );
}

/** Separador entre o Google e o formulário de e-mail. */
export function OrDivider() {
    return (
        <div className="flex items-center gap-3 text-label text-muted" aria-hidden>
            <span className="h-px flex-1 bg-line"/>
            ou com e-mail
            <span className="h-px flex-1 bg-line"/>
        </div>
    );
}
