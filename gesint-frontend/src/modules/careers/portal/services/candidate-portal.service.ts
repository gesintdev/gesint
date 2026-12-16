import type {
    CandidatePortalApplication,
    CandidatePortalLoginPayload,
    CandidatePortalMe,
    CandidatePortalOffer,
    CandidatePortalPreAdmission,
    CandidatePortalTokenResponse,
} from "@/modules/careers/portal/dto/candidate-portal.dto";
import {
    candidateSessionFromTokenResponse,
    clearCandidateSession,
    readCandidateSession,
    writeCandidateSession,
} from "@/modules/careers/portal/lib/candidate-session";
import type { CareersApplicationPayload, CareersApplicationResult } from "@/modules/careers/shared/dto/careers.dto";
import { apiFetch } from "@/shared/lib/api.client";

const AUTH_BASE = "/api/v1/public/candidate/auth";
const PORTAL_BASE = "/api/v1/candidate-portal";

async function withCandidateToken<T>(
    path: string,
    init: Omit<RequestInit, "body"> & { method?: string; body?: unknown } = {},
): Promise<T> {
    const session = await ensureFreshSession();
    if (!session) {
        throw new Error("CANDIDATE_PORTAL_UNAUTHORIZED");
    }
    try {
        return await apiFetch<T>(path, {
            method: init.method,
            body: init.body,
            token: session.accessToken,
            skipAuth: false,
            skipAuthRetry: true,
        });
    } catch (error) {
        const status = (error as { status?: number })?.status;
        if (status === 401) {
            clearCandidateSession();
        }
        throw error;
    }
}

async function ensureFreshSession() {
    const session = readCandidateSession();
    if (!session) {
        return null;
    }
    if (session.expiresAt > Date.now() + 15_000) {
        return session;
    }
    try {
        const refreshed = await apiFetch<CandidatePortalTokenResponse>(`${AUTH_BASE}/refresh`, {
            method: "POST",
            body: { refreshToken: session.refreshToken },
            skipAuth: true,
            skipAuthRetry: true,
        });
        const next = candidateSessionFromTokenResponse(refreshed);
        writeCandidateSession(next);
        return next;
    } catch {
        clearCandidateSession();
        return null;
    }
}

function publicPost<T>(path: string, body: unknown): Promise<T> {
    return apiFetch<T>(`${AUTH_BASE}${path}`, { method: "POST", body, skipAuth: true, skipAuthRetry: true });
}

function persistTokens(response: CandidatePortalTokenResponse) {
    writeCandidateSession(candidateSessionFromTokenResponse(response));
    return response;
}

class CandidatePortalService {
    async login(payload: CandidatePortalLoginPayload): Promise<CandidatePortalTokenResponse> {
        const response = await apiFetch<CandidatePortalTokenResponse>(`${AUTH_BASE}/login`, {
            method: "POST",
            body: payload,
            skipAuth: true,
            skipAuthRetry: true,
        });
        return persistTokens(response);
    }

    /** Cria a conta: o backend manda o código ao e-mail (resposta igual exista ou não a conta). */
    startSignup(payload: { fullName: string; email: string; password: string }): Promise<void> {
        return publicPost<void>("/signup", payload);
    }

    resendSignupCode(email: string): Promise<void> {
        return publicPost<void>("/signup/resend", { email });
    }

    async confirmSignup(email: string, code: string): Promise<CandidatePortalTokenResponse> {
        return persistTokens(await publicPost<CandidatePortalTokenResponse>("/signup/confirm", { email, code }));
    }

    forgotPassword(email: string): Promise<void> {
        return publicPost<void>("/password/forgot", { email });
    }

    async resetPassword(email: string, code: string, password: string): Promise<CandidatePortalTokenResponse> {
        return persistTokens(
            await publicPost<CandidatePortalTokenResponse>("/password/reset", { email, code, password }),
        );
    }

    logout(): void {
        clearCandidateSession();
    }

    /** Candidatura na vaga desta empresa com a conta logada (o e-mail e sempre o da conta). */
    applyToVacancy(
        slug: string,
        payload: CareersApplicationPayload,
        resume?: File | null,
    ): Promise<CareersApplicationResult> {
        const formData = new FormData();
        formData.append("data", new Blob([JSON.stringify(payload)], { type: "application/json" }));
        if (resume) {
            formData.append("resume", resume);
        }
        return withCandidateToken<CareersApplicationResult>(
            `${PORTAL_BASE}/applications/vacancy/${encodeURIComponent(slug)}`,
            { method: "POST", body: formData },
        );
    }

    me(): Promise<CandidatePortalMe> {
        return withCandidateToken<CandidatePortalMe>(`${PORTAL_BASE}/me`);
    }

    updateProfile(payload: { fullName?: string; phone?: string }): Promise<CandidatePortalMe> {
        return withCandidateToken<CandidatePortalMe>(`${PORTAL_BASE}/me`, {
            method: "PUT",
            body: payload,
        });
    }

    updateConsents(payload: { talentPoolConsent?: boolean }): Promise<CandidatePortalMe> {
        return withCandidateToken<CandidatePortalMe>(`${PORTAL_BASE}/me/consents`, {
            method: "PUT",
            body: payload,
        });
    }

    listApplications(): Promise<CandidatePortalApplication[]> {
        return withCandidateToken<CandidatePortalApplication[]>(`${PORTAL_BASE}/applications`);
    }

    getApplicationByVacancySlug(slug: string): Promise<CandidatePortalApplication> {
        return withCandidateToken<CandidatePortalApplication>(
            `${PORTAL_BASE}/applications/by-vacancy/${encodeURIComponent(slug)}`,
        );
    }

    withdraw(applicationId: string): Promise<CandidatePortalApplication> {
        return withCandidateToken<CandidatePortalApplication>(
            `${PORTAL_BASE}/applications/${encodeURIComponent(applicationId)}/withdraw`,
            { method: "POST" },
        );
    }

    listOffers(): Promise<CandidatePortalOffer[]> {
        return withCandidateToken<CandidatePortalOffer[]>(`${PORTAL_BASE}/offers`);
    }

    acceptOffer(applicationId: string): Promise<CandidatePortalOffer> {
        return withCandidateToken<CandidatePortalOffer>(
            `${PORTAL_BASE}/applications/${encodeURIComponent(applicationId)}/offer/accept`,
            { method: "POST" },
        );
    }

    declineOffer(applicationId: string, reason?: string): Promise<CandidatePortalOffer> {
        return withCandidateToken<CandidatePortalOffer>(
            `${PORTAL_BASE}/applications/${encodeURIComponent(applicationId)}/offer/decline`,
            { method: "POST", body: reason ? { reason } : {} },
        );
    }

    getPreAdmission(token?: string | null): Promise<CandidatePortalPreAdmission> {
        const qs = token ? `?token=${encodeURIComponent(token)}` : "";
        return withCandidateToken<CandidatePortalPreAdmission>(`${PORTAL_BASE}/pre-admission${qs}`);
    }

    updatePreAdmission(
        payload: Partial<CandidatePortalPreAdmission>,
        token?: string | null,
    ): Promise<CandidatePortalPreAdmission> {
        const qs = token ? `?token=${encodeURIComponent(token)}` : "";
        return withCandidateToken<CandidatePortalPreAdmission>(`${PORTAL_BASE}/pre-admission${qs}`, {
            method: "PUT",
            body: payload,
        });
    }

    completePreAdmission(token?: string | null): Promise<CandidatePortalPreAdmission> {
        const qs = token ? `?token=${encodeURIComponent(token)}` : "";
        return withCandidateToken<CandidatePortalPreAdmission>(`${PORTAL_BASE}/pre-admission/complete${qs}`, {
            method: "POST",
        });
    }

    async uploadPreAdmissionDocument(
        file: File,
        documentType: string,
        token?: string | null,
    ): Promise<CandidatePortalPreAdmission> {
        const session = await ensureFreshSession();
        if (!session) {
            throw new Error("CANDIDATE_PORTAL_UNAUTHORIZED");
        }
        const form = new FormData();
        form.append("file", file);
        const qs = new URLSearchParams({ documentType });
        if (token) qs.set("token", token);
        try {
            return await apiFetch<CandidatePortalPreAdmission>(
                `${PORTAL_BASE}/pre-admission/documents?${qs.toString()}`,
                {
                    method: "POST",
                    body: form,
                    token: session.accessToken,
                    skipAuth: false,
                    skipAuthRetry: true,
                },
            );
        } catch (error) {
            const status = (error as { status?: number })?.status;
            if (status === 401) {
                clearCandidateSession();
            }
            throw error;
        }
    }
}

export const candidatePortalService = new CandidatePortalService();

export const candidatePortalKeys = {
    me: ["candidate-portal", "me"] as const,
    applications: ["candidate-portal", "applications"] as const,
    offers: ["candidate-portal", "offers"] as const,
    preAdmission: (token?: string | null) => ["candidate-portal", "pre-admission", token ?? ""] as const,
    byVacancy: (slug: string) => ["candidate-portal", "applications", "vacancy", slug] as const,
};
