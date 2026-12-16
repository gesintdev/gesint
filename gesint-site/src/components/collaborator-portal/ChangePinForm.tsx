"use client";

import {useState, type FormEvent} from "react";

import {FormNotice, TextField} from "@/components/forms";
import {Button} from "@/components/ui";
import {portalAction} from "@/collaborator-portal/api";
import {onlyDigits} from "@/lib/digits";

/** Troca do PIN. O backend confere o PIN atual e desconecta os outros aparelhos. */
export function ChangePinForm() {
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [again, setAgain] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);
    const [sending, setSending] = useState(false);

    async function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setDone(false);
        if (current.length !== 6 || next.length !== 6) return setError("O PIN tem 6 números.");
        if (next !== again) return setError("Os dois PINs novos não são iguais.");
        if (next === current) return setError("O PIN novo precisa ser diferente do atual.");
        setError(null);
        setSending(true);
        const result = await portalAction("/pin", {method: "PUT", body: {currentPin: current, newPin: next}});
        setSending(false);
        if (!result.ok) return setError(result.message);
        setDone(true);
        setCurrent("");
        setNext("");
        setAgain("");
    }

    const pinField = (label: string, name: string, value: string, set: (value: string) => void, autoComplete: string) => (
        <TextField
            label={label}
            type="password"
            name={name}
            inputMode="numeric"
            autoComplete={autoComplete}
            placeholder="6 números"
            value={value}
            onChange={(event) => set(onlyDigits(event.target.value, 6))}
            required
        />
    );

    return (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
            {pinField("PIN atual", "pin-atual", current, setCurrent, "current-password")}
            <div className="grid gap-5 sm:grid-cols-2">
                {pinField("PIN novo", "pin-novo", next, setNext, "new-password")}
                {pinField("Repita o PIN novo", "pin-novo-repetido", again, setAgain, "new-password")}
            </div>
            <FormNotice show={Boolean(error)} role="alert">
                {error}
            </FormNotice>
            <FormNotice show={done} tone="success">
                PIN alterado. Use o novo PIN na próxima entrada. Os outros aparelhos foram desconectados.
            </FormNotice>
            <Button type="submit" variant="outline" className="self-start" disabled={sending}>
                {sending ? "Trocando…" : "Trocar PIN"}
            </Button>
        </form>
    );
}
