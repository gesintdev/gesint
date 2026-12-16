import { doRequest } from "@/shared/lib/api.client";

export type PasswordSetupValidateResponse = {
    valid: boolean;
    firstAccessCompleted: boolean;
};

export const publicAuthService = {
    /** Confere e-mail + código (conta uma tentativa no backend). */
    validatePasswordSetupCode(email: string, code: string): Promise<PasswordSetupValidateResponse> {
        return doRequest<PasswordSetupValidateResponse>("/api/v1/auth/password-setup/validate", {
            method: "POST",
            body: { email, code },
            skipAuth: true,
            skipAuthRetry: true,
        });
    },

    setupPassword(payload: {
        email: string;
        code: string;
        password: string;
        passwordConfirmation: string;
    }): Promise<void> {
        return doRequest<void>("/api/v1/auth/password-setup", {
            method: "POST",
            body: payload,
            skipAuth: true,
            skipAuthRetry: true,
            responseType: "void",
        });
    },

    /** Envia um código novo para o e-mail. Responde igual exista ou não a conta. */
    forgotPassword(email: string): Promise<void> {
        return doRequest<void>("/api/v1/auth/forgot-password", {
            method: "POST",
            body: { email },
            skipAuth: true,
            skipAuthRetry: true,
            responseType: "void",
        });
    },
};
