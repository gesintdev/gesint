import { Button } from "@/shared/components/ui/Button";
import { LineContainer } from "@/shared/components/ui/line-container/LineContainer";

type CrudFormLoadErrorProps = {
    /** Mensagem já tratada (ex.: `ExceptionCapture.displayMessage`). */
    message: string;
    onBack: () => void;
};

/** Cadastro que não conseguiu carregar o registro: mensagem e "Voltar" para a listagem. */
export function CrudFormLoadError({ message, onBack }: CrudFormLoadErrorProps) {
    return (
        <div className="flex flex-col items-start gap-gesint p-gesint">
            <p className="text-sm font-medium text-error">{message}</p>
            <LineContainer align="start">
                <Button variant="ghost" size="sm" onClick={onBack}>
                    Voltar
                </Button>
            </LineContainer>
        </div>
    );
}
