"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createLucideIcon } from "lucide-react";
import type { MouseEvent } from "react";
import { toast } from "sonner";

import { admissionprocessKeys } from "@/modules/rh/person/collaborators/admission/admission.query";
import { ADMISSION_CLIENT_MESSAGES } from "@/modules/rh/person/collaborators/admission/exceptions/admission-process.messages";
import { admissionprocessService } from "@/modules/rh/person/collaborators/admission/services/admission-process.service";
import { useHasPermission } from "@/shared/auth/permissions";
import { TableActionButton } from "@/shared/components/crud/TableActionButton";
import { Button } from "@/shared/components/ui/Button";
import { ExceptionCapture } from "@/shared/exceptions";

/**
 * Glifo `numbers` do Lucide (desde a 1.64). O lucide-react fixado no projeto ainda não exporta esse ícone.
 */
const Numbers = createLucideIcon("numbers", [
    ["path", { d: "m10 4 2.6-1.95a.25.25 0 0 1 .4.2V10" }],
    ["path", { d: "M16 14.535A4 4 0 0 1 18 14a2 2 0 0 1 0 4 2 2 0 0 1 0 4 4 4 0 0 1-2-.535" }],
    ["path", { d: "M8 22H4.5a.5.5 0 0 1-.5-.5c0-2.68 4-2.932 4-5.5a2 2 0 0 0-2-2 2.5 2.5 0 0 0-2 1" }],
]);

type GenerateAdmissionAccessCodeButtonProps = {
    admissionId: string;
    className?: string;
    /** Evita que o clique abra a linha da esteira ou da listagem. */
    stopPropagation?: boolean;
    /** Na listagem, vira o botão quadrado de ação da grid, só com o ícone. */
    asTableAction?: boolean;
};

export function GenerateAdmissionAccessCodeButton({
    admissionId,
    className,
    stopPropagation = false,
    asTableAction = false,
}: GenerateAdmissionAccessCodeButtonProps) {
    const queryClient = useQueryClient();
    const canWrite = useHasPermission("admission:write");
    const canPipeline = useHasPermission("admission:pipeline");
    const mutation = useMutation({
        mutationFn: () => admissionprocessService.issueAccessCode(admissionId),
        onSuccess: async (result) => {
            toast.success(`Cod. Colab. gerado: ${result.accessCode}`);
            await queryClient.invalidateQueries({ queryKey: admissionprocessKeys.all });
        },
        onError: (error: unknown) => {
            toast.error(
                ExceptionCapture.displayMessage(error, ADMISSION_CLIENT_MESSAGES.ACCESS_CODE_GENERATE_FAILED),
            );
        },
    });

    if (!canWrite && !canPipeline) return null;

    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        if (stopPropagation) {
            event.stopPropagation();
            event.preventDefault();
        }
        mutation.mutate();
    };

    if (asTableAction) {
        return (
            <TableActionButton
                actionVariant="open"
                aria-label="Gerar código"
                title="Gerar código"
                className={className}
                loading={mutation.isPending}
                leftIcon={<Numbers className="size-3.5" />}
                onClick={handleClick}
            />
        );
    }

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            className={className}
            loading={mutation.isPending}
            onClick={handleClick}
        >
            Gerar código
        </Button>
    );
}
