"use client";

import { useMutation } from "@tanstack/react-query";
import { type SubmitEvent, useState } from "react";
import { toast } from "sonner";

import { accountService } from "@/modules/cfg/account/services/account.service";
import { useCrudFormDirty } from "@/shared/components/crud/useCrudFormDirty";
import { useFormDirtyByComparison } from "@/shared/components/crud/useFormDirtyByComparison";
import { KeyRound } from "@/shared/components/icons";
import { Button } from "@/shared/components/ui/Button";
import { FormSection } from "@/shared/components/ui/FormSection";
import { InputPassword } from "@/shared/components/ui/input";
import { ExceptionCapture } from "@/shared/exceptions";

const EMPTY_PASSWORD_FORM = { currentPassword: "", newPassword: "", newPasswordConfirmation: "" };

/** Troca de senha: formulário próprio, separado das preferências (que salvam no clique). */
export function AccountPasswordSection() {
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [newPasswordConfirmation, setNewPasswordConfirmation] = useState("");
    const [error, setError] = useState<string | null>(null);
    useCrudFormDirty(
        useFormDirtyByComparison({ currentPassword, newPassword, newPasswordConfirmation }, EMPTY_PASSWORD_FORM),
    );

    const mutation = useMutation({
        mutationFn: () => accountService.changePassword({ currentPassword, newPassword, newPasswordConfirmation }),
        onSuccess: () => {
            setCurrentPassword("");
            setNewPassword("");
            setNewPasswordConfirmation("");
            setError(null);
            toast.success("Senha atualizada");
        },
        onError: (err: unknown) => {
            const ex = ExceptionCapture.handle(err, { fallbackMessage: "Não foi possível alterar a senha." });
            setError(ex.displayMessage);
        },
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        if (newPassword.length < 8) {
            setError("A senha deve ter no mínimo 8 caracteres");
            return;
        }
        if (newPassword !== newPasswordConfirmation) {
            setError("A senha e a confirmação não conferem");
            return;
        }
        mutation.mutate();
    };

    return (
        <FormSection title="Alterar senha">
            <form onSubmit={handleSubmit} className="@container min-w-0 sm:col-span-12">
                <div className="grid items-start gap-3 @2xl:grid-cols-3">
                    <InputPassword
                        label="Senha atual"
                        autoComplete="current-password"
                        value={currentPassword}
                        onValueChange={setCurrentPassword}
                        required
                    />
                    <InputPassword
                        label="Nova senha"
                        autoComplete="new-password"
                        value={newPassword}
                        onValueChange={setNewPassword}
                        required
                        hint="Mínimo de 8 caracteres"
                    />
                    <InputPassword
                        label="Confirmar nova senha"
                        autoComplete="new-password"
                        value={newPasswordConfirmation}
                        onValueChange={setNewPasswordConfirmation}
                        required
                    />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
                    {error ? <p className="gesint-error-text mr-auto min-w-0">{error}</p> : null}
                    <Button
                        type="submit"
                        variant="primary"
                        leftIcon={<KeyRound className="size-4" />}
                        loading={mutation.isPending}
                    >
                        Salvar senha
                    </Button>
                </div>
            </form>
        </FormSection>
    );
}
