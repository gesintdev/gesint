"use client";

import { createContext, type ReactNode, useContext } from "react";

const FormReadOnlyContext = createContext(false);

/**
 * Formulário só para consulta (quem tem a leitura do menu, mas não a escrita). Todo campo de
 * `@/shared/components/ui/input` e todo `Button` dentro dele ficam desativados, menos as ações de consulta
 * (`readOnlySafe`: ver e baixar anexo). O `Modal` abre uma
 * superfície nova e volta ao normal, para o Fechar e a navegação de um detalhe continuarem valendo.
 */
export function FormReadOnlyProvider({ readOnly, children }: { readOnly: boolean; children: ReactNode }) {
    return <FormReadOnlyContext.Provider value={readOnly}>{children}</FormReadOnlyContext.Provider>;
}

export function useFormReadOnly(): boolean {
    return useContext(FormReadOnlyContext);
}

/** `disabled` do campo somado ao modo consulta do formulário em volta. */
export function useFieldDisabled(disabled: boolean | undefined): boolean {
    const readOnly = useContext(FormReadOnlyContext);
    return Boolean(disabled) || readOnly;
}
