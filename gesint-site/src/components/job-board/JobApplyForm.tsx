"use client";

import {type FormEvent, type ReactNode, useId, useState} from "react";

import {Button} from "@/components/ui";
import {Checkbox, FormNotice, rejectInvalidForm, SelectField, TextAreaField, TextField} from "@/components/forms";
import {SmartLink} from "@/components/SmartLink";
import {digitsOnly} from "@/lib/fields";
import type {TalentMe} from "@/job-board/types";

const UFS = [
    "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ",
    "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
];
const MAX_RESUME_BYTES = 10 * 1024 * 1024;

type Experience = {companyName: string; jobTitle: string; startDate: string; endDate: string; currentJob: boolean};
const emptyExperience = (): Experience => ({companyName: "", jobTitle: "", startDate: "", endDate: "", currentJob: false});

/**
 * Candidatura pelo Portal de Vagas. Vai para o Route Handler do site (que valida e repassa ao backend da
 * empresa). Pede só o mínimo do processo seletivo: sem CPF e sem data de nascimento.
 */
export function JobApplyForm({
    publicSlug,
    jobTitle,
    companyName,
    privacyNotice,
    talentPoolMonths,
    account = null,
    signIn = null,
}: {
    publicSlug: string;
    jobTitle: string;
    companyName: string;
    privacyNotice: ReactNode;
    talentPoolMonths: number;
    /** Candidato logado: nome sugerido e e-mail fixo (o backend usa sempre o e-mail da conta). */
    account?: TalentMe | null;
    /** Sem login: botão para entrar com Google antes de se candidatar. */
    signIn?: ReactNode;
}) {
    const fileId = useId();
    const [resume, setResume] = useState<File | null>(null);
    const [withoutResume, setWithoutResume] = useState(false);
    const [experiences, setExperiences] = useState<Experience[]>([emptyExperience()]);
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);
    const [done, setDone] = useState("");

    if (done) {
        return (
            <div role="status" className="grid gap-3">
                <p className="text-title-sm font-light tracking-section text-ink">Candidatura enviada.</p>
                <p className="text-body text-muted">
                    {done} Você vai receber o retorno de {companyName} pelo e-mail e telefone informados.
                </p>
                {account ? (
                    <SmartLink href="/vagas/minhas-candidaturas" className="cp-link">
                        Acompanhar em Minhas candidaturas
                    </SmartLink>
                ) : null}
                <SmartLink href="/vagas" className="cp-link">
                    Ver outras vagas
                </SmartLink>
            </div>
        );
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (rejectInvalidForm(event)) return;
        const form = new FormData(event.currentTarget);
        setError("");
        if (!withoutResume && !resume) {
            setError("Envie o currículo ou marque que vai informar as experiências.");
            return;
        }
        if (resume && resume.size > MAX_RESUME_BYTES) {
            setError("O currículo pode ter até 10 MB.");
            return;
        }
        const filled = experiences.filter((item) => item.companyName.trim() && item.jobTitle.trim() && item.startDate);
        if (withoutResume && !filled.length) {
            setError("Informe pelo menos uma experiência com empresa, cargo e início.");
            return;
        }
        const data = {
            fullName: String(form.get("fullName") ?? ""),
            email: String(form.get("email") ?? ""),
            phone: digitsOnly(String(form.get("phone") ?? "")),
            city: String(form.get("city") ?? ""),
            stateCode: String(form.get("stateCode") ?? ""),
            linkedinUrl: String(form.get("linkedinUrl") ?? ""),
            portfolioUrl: String(form.get("portfolioUrl") ?? ""),
            salaryExpectation: Number(digitsOnly(String(form.get("salaryExpectation") ?? ""))) || null,
            coverLetter: String(form.get("coverLetter") ?? ""),
            experiences: withoutResume ? filled : [],
            privacyConsent: form.get("privacyConsent") === "on",
            talentPoolConsent: form.get("talentPoolConsent") === "on",
        };
        const body = new FormData();
        body.set("data", JSON.stringify(data));
        body.set("website", String(form.get("website") ?? ""));
        if (resume && !withoutResume) body.set("resume", resume);
        setSending(true);
        try {
            const response = await fetch(`/api/vagas/${publicSlug}/candidatura`, {method: "POST", body});
            const payload = (await response.json().catch(() => ({}))) as {message?: string};
            if (!response.ok) {
                setError(payload.message ?? "Não foi possível enviar agora. Tente de novo em instantes.");
                return;
            }
            setDone(payload.message ?? "Candidatura recebida!");
        } catch {
            setError("Sem conexão. Confira a internet e tente de novo.");
        } finally {
            setSending(false);
        }
    }

    return (
        <form onSubmit={submit} className="relative grid gap-5">
            <div>
                <p className="text-title-sm font-light tracking-section text-ink">Candidatar-se</p>
                <p className="mt-1 text-ui text-muted">{jobTitle}</p>
            </div>
            {signIn ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-surface px-4 py-3">
                    <p className="text-small text-muted">Entre com Google para acompanhar esta candidatura depois.</p>
                    {signIn}
                </div>
            ) : null}
            {/* Isca para robôs: invisível para pessoas e leitores de tela. */}
            <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
                <label>
                    Site
                    <input name="website" tabIndex={-1} autoComplete="off"/>
                </label>
            </div>
            <TextField
                label="Nome completo"
                name="fullName"
                required
                maxLength={200}
                autoComplete="name"
                defaultValue={account?.fullName}
            />
            <div className="grid gap-5 md:grid-cols-2">
                {account ? (
                    <TextField label="E-mail" name="email" type="email" required value={account.email} readOnly hint={<span className="text-label text-muted">Da sua conta Google</span>}/>
                ) : (
                    <TextField label="E-mail" name="email" type="email" required maxLength={200} autoComplete="email"/>
                )}
                <TextField label="Celular com DDD" name="phone" type="tel" required autoComplete="tel"/>
            </div>
            <div className="grid gap-5 md:grid-cols-[1fr_160px]">
                <TextField label="Cidade onde mora" name="city" maxLength={120} autoComplete="address-level2"/>
                <SelectField label="UF" name="stateCode" options={UFS}/>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
                <TextField label="LinkedIn (opcional)" name="linkedinUrl" maxLength={300} inputMode="url"/>
                <TextField label="Pretensão salarial (opcional)" name="salaryExpectation" inputMode="numeric" maxLength={9}/>
            </div>

            {!withoutResume ? (
                <div>
                    <p className="text-small font-medium text-ink">Currículo</p>
                    <label htmlFor={fileId} className="jb-file mt-2">
                        <span className="font-medium text-ink">{resume ? resume.name : "Escolher arquivo"}</span>
                        <span className="text-label">PDF, DOC ou DOCX, até 10 MB</span>
                        <input
                            id={fileId}
                            type="file"
                            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                            className="sr-only"
                            onChange={(event) => setResume(event.target.files?.[0] ?? null)}
                        />
                    </label>
                </div>
            ) : (
                <fieldset className="grid gap-4">
                    <legend className="text-small font-medium text-ink">Experiências</legend>
                    {experiences.map((item, index) => (
                        <div key={index} className="grid gap-4 rounded-control border border-line p-4 md:grid-cols-2">
                            <TextField
                                label="Empresa"
                                value={item.companyName}
                                maxLength={200}
                                onChange={(event) => updateExperience(index, {companyName: event.target.value})}
                            />
                            <TextField
                                label="Cargo"
                                value={item.jobTitle}
                                maxLength={200}
                                onChange={(event) => updateExperience(index, {jobTitle: event.target.value})}
                            />
                            <TextField
                                label="Início"
                                type="date"
                                value={item.startDate}
                                onChange={(event) => updateExperience(index, {startDate: event.target.value})}
                            />
                            <TextField
                                label="Fim"
                                type="date"
                                value={item.endDate}
                                disabled={item.currentJob}
                                onChange={(event) => updateExperience(index, {endDate: event.target.value})}
                            />
                            <Checkbox
                                label="Trabalho aqui atualmente"
                                checked={item.currentJob}
                                onChange={(event) => updateExperience(index, {currentJob: event.target.checked, endDate: ""})}
                            />
                        </div>
                    ))}
                    {experiences.length < 5 ? (
                        <button
                            type="button"
                            className="cp-link justify-self-start"
                            onClick={() => setExperiences((list) => [...list, emptyExperience()])}
                        >
                            + Adicionar experiência
                        </button>
                    ) : null}
                </fieldset>
            )}
            <Checkbox
                label="Não tenho currículo em arquivo; vou informar minhas experiências"
                checked={withoutResume}
                onChange={(event) => setWithoutResume(event.target.checked)}
            />
            <TextAreaField label="Apresentação (opcional)" name="coverLetter" maxLength={5000}/>

            <div>
                <p className="text-small font-medium text-ink">Aviso de privacidade</p>
                <div className="jb-privacy mt-2">{privacyNotice}</div>
            </div>
            <Checkbox name="privacyConsent" required label="Li o aviso de privacidade e concordo com o uso dos meus dados neste processo seletivo."/>
            <Checkbox
                name="talentPoolConsent"
                label={`Quero entrar no banco de talentos desta empresa por ${talentPoolMonths} meses (opcional).`}
            />
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            <Button type="submit" disabled={sending} className="w-full md:w-auto md:justify-self-start">
                {sending ? "Enviando..." : "Enviar candidatura"}
            </Button>
        </form>
    );

    function updateExperience(index: number, changes: Partial<Experience>) {
        setExperiences((list) => list.map((item, position) => (position === index ? {...item, ...changes} : item)));
    }
}
