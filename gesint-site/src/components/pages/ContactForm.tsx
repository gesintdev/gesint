"use client";

import {useState, type FormEvent} from "react";

import {Checkbox, FormNotice, rejectInvalidForm, SelectField, TextAreaField, TextField} from "@/components/forms";
import {Button} from "@/components/ui";

const teamSizes = ["Até 20 colaboradores", "21 a 50", "51 a 200", "201 a 500", "Mais de 500"];
const interests = ["Departamento pessoal", "Recursos humanos", "Gestão de ponto", "DP e RH", "Ainda estou conhecendo"];

/** Fale com a Gesint. O envio usa o SMTP da plataforma e chega na caixa configurada do site. */
export function ContactForm() {
    const [name, setName] = useState("");
    const [company, setCompany] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [teamSize, setTeamSize] = useState("");
    const [interest, setInterest] = useState("");
    const [message, setMessage] = useState("");
    const [consent, setConsent] = useState(false);
    const [website, setWebsite] = useState("");
    const [pending, setPending] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending || sent || rejectInvalidForm(event)) return;
        setError(null);
        setPending(true);
        try {
            const response = await fetch("/api/contact", {
                method: "POST",
                headers: {"Content-Type": "application/json", Accept: "application/json"},
                body: JSON.stringify({name, company, email, phone, teamSize, interest, message, consent, website}),
            });
            if (response.ok) {
                setSent(true);
                return;
            }
            const payload = (await response.json().catch(() => null)) as {message?: string} | null;
            setError(payload?.message || "Não foi possível enviar agora. Tente de novo.");
        } catch {
            setError("Não foi possível enviar agora. Tente de novo em instantes.");
        } finally {
            setPending(false);
        }
    }

    return (
        <form method="post" noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
            <div className="grid gap-5 sm:grid-cols-2">
                <TextField label="Nome" name="nome" placeholder="Como podemos te chamar?" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required/>
                <TextField label="Empresa" name="empresa" placeholder="Nome da empresa" autoComplete="organization" value={company} onChange={(event) => setCompany(event.target.value)}/>
                <TextField label="E-mail corporativo" type="email" name="email" placeholder="voce@suaempresa.com.br" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required/>
                <TextField label="Telefone" type="tel" name="telefone" placeholder="(00) 00000-0000" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)}/>
                <SelectField label="Tamanho do time" name="tamanho" options={teamSizes} value={teamSize} onChange={(event) => setTeamSize(event.target.value)}/>
                <SelectField label="Interesse" name="interesse" options={interests} value={interest} onChange={(event) => setInterest(event.target.value)}/>
            </div>
            <TextAreaField label="Conte um pouco da sua rotina" name="mensagem" placeholder="Quais desafios de DP e RH vocês têm hoje?" value={message} onChange={(event) => setMessage(event.target.value)} required/>
            <label className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden>
                Site
                <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)}/>
            </label>
            <Checkbox name="aceite" label="Concordo em ser contatado pela Gesint sobre esta solicitação." checked={consent} onChange={(event) => setConsent(event.target.checked)}/>
            <Button type="submit" className="w-full sm:w-fit" disabled={pending || sent}>
                {pending ? "Enviando..." : sent ? "Mensagem enviada" : "Enviar mensagem  ↗"}
            </Button>
            <FormNotice show={sent} tone="success">Mensagem enviada. A Gesint responde neste e-mail.</FormNotice>
            <FormNotice show={error !== null} role="alert">{error}</FormNotice>
        </form>
    );
}
