"use client";

import {TextField} from "@/components/forms";
import {onlyDigits} from "@/lib/digits";

/** Código de 6 números enviado por e-mail (o celular sugere o código da mensagem). */
export function CodeField({value, onChange}: {value: string; onChange: (value: string) => void}) {
    return (
        <TextField
            label="Código de confirmação"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="6 números"
            value={value}
            onChange={(event) => onChange(onlyDigits(event.target.value, 6))}
            required
        />
    );
}
