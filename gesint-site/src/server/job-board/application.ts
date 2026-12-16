import "server-only";

/**
 * Validação da candidatura no servidor do site, antes de repassar ao backend (que valida de novo).
 * Só campos conhecidos seguem adiante; o resto do corpo é descartado.
 */

export const MAX_RESUME_BYTES = 10 * 1024 * 1024;
const RESUME_EXTENSIONS = [".pdf", ".doc", ".docx"];
const MAX_EXPERIENCES = 20;

export class ApplicationInputError extends Error {}

type ExperienceInput = {
    companyName: string;
    jobTitle: string;
    startDate: string;
    endDate: string | null;
    currentJob: boolean;
};

export type ApplicationData = {
    fullName: string;
    email: string;
    phone: string;
    city: string | null;
    stateCode: string | null;
    linkedinUrl: string | null;
    portfolioUrl: string | null;
    coverLetter: string | null;
    salaryExpectation: number | null;
    referralSource: string;
    experiences: ExperienceInput[];
    privacyConsent: true;
    talentPoolConsent: boolean;
};

function text(value: unknown, max: number): string {
    return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function optional(value: unknown, max: number): string | null {
    return text(value, max) || null;
}

function url(value: unknown): string | null {
    const raw = text(value, 300);
    if (!raw) return null;
    try {
        const parsed = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
        return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
    } catch {
        return null;
    }
}

function isoDate(value: unknown): string | null {
    const raw = text(value, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

export function parseApplicationData(raw: unknown): ApplicationData {
    const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const fullName = text(body.fullName, 200);
    const email = text(body.email, 200).toLowerCase();
    const phone = text(body.phone, 20).replace(/\D/g, "");
    if (fullName.length < 3) throw new ApplicationInputError("Informe seu nome completo.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApplicationInputError("Informe um e-mail válido.");
    if (phone.length < 10 || phone.length > 13) throw new ApplicationInputError("Informe um telefone com DDD.");
    if (body.privacyConsent !== true) {
        throw new ApplicationInputError("Para se candidatar, aceite o aviso de privacidade.");
    }
    const state = text(body.stateCode, 2).toUpperCase();
    const salary = typeof body.salaryExpectation === "number" ? body.salaryExpectation : Number(body.salaryExpectation);
    const experiences = (Array.isArray(body.experiences) ? body.experiences : [])
        .slice(0, MAX_EXPERIENCES)
        .map((item) => (item && typeof item === "object" ? item : {}) as Record<string, unknown>)
        .map((item) => ({
            companyName: text(item.companyName, 200),
            jobTitle: text(item.jobTitle, 200),
            startDate: isoDate(item.startDate) ?? "",
            endDate: item.currentJob === true ? null : isoDate(item.endDate),
            currentJob: item.currentJob === true,
        }))
        .filter((item) => item.companyName && item.jobTitle && item.startDate);
    return {
        fullName,
        email,
        phone,
        city: optional(body.city, 120),
        stateCode: /^[A-Z]{2}$/.test(state) ? state : null,
        linkedinUrl: url(body.linkedinUrl),
        portfolioUrl: url(body.portfolioUrl),
        coverLetter: optional(body.coverLetter, 5000),
        salaryExpectation: Number.isFinite(salary) && salary > 0 && salary < 10_000_000 ? salary : null,
        referralSource: "portal-de-vagas-gesint",
        experiences,
        privacyConsent: true,
        talentPoolConsent: body.talentPoolConsent === true,
    };
}

/** Currículo opcional; quando vem, só PDF, DOC ou DOCX até 10 MB (o backend confere o conteúdo). */
export function checkResume(file: FormDataEntryValue | null): File | null {
    if (!(file instanceof File) || file.size === 0) return null;
    const name = file.name.toLowerCase();
    if (!RESUME_EXTENSIONS.some((extension) => name.endsWith(extension))) {
        throw new ApplicationInputError("Envie o currículo em PDF, DOC ou DOCX.");
    }
    if (file.size > MAX_RESUME_BYTES) throw new ApplicationInputError("O currículo pode ter até 10 MB.");
    return file;
}
