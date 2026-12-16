"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ExceptionCapture } from "@/shared/exceptions";
import { AppException } from "@/shared/exceptions/app.exception";
import { isValidCnpj } from "@/shared/lib/input/cnpj";
import { addressService, type CnpjLookup } from "@/shared/services/address.service";

const CNPJ_NOT_FOUND_CODE = "ADDRESS_CNPJ_NOT_FOUND";

function isCnpjNotFound(error: unknown): boolean {
    return error instanceof AppException && (error.code === CNPJ_NOT_FOUND_CODE || error.status === 404);
}

type UseCnpjLookupOptions = {
    onFound: (_result: CnpjLookup) => void;
    /** CNPJ ausente da base pública (ex.: a tela limpa os dados do CNPJ anterior). */
    onNotFound?: (_cnpj: string) => void;
};

/**
 * Busca automática de dados públicos do CNPJ pelo backend (`/api/v1/addresses/cnpj`):
 * dispara quando o CNPJ fica completo e válido e não repete o mesmo número.
 */
export function useCnpjLookup({ onFound, onNotFound }: UseCnpjLookupOptions) {
    const [loading, setLoading] = useState(false);
    const lastLookupRef = useRef("");
    const onFoundRef = useRef(onFound);
    const onNotFoundRef = useRef(onNotFound);
    useEffect(() => {
        onFoundRef.current = onFound;
        onNotFoundRef.current = onNotFound;
    }, [onFound, onNotFound]);

    const lookup = useCallback(async (digits: string) => {
        if (digits.length < 14) {
            lastLookupRef.current = "";
            return;
        }
        if (digits === lastLookupRef.current || !isValidCnpj(digits)) return;
        lastLookupRef.current = digits;
        setLoading(true);
        try {
            const result = await addressService.findByCnpj(digits);
            if (lastLookupRef.current !== digits) return;
            onFoundRef.current(result);
            toast.success("Dados do CNPJ preenchidos automaticamente.");
        } catch (err) {
            if (lastLookupRef.current !== digits) return;
            if (isCnpjNotFound(err)) {
                onNotFoundRef.current?.(digits);
                toast.info("CNPJ não encontrado na base pública. Preencha os dados manualmente.");
                return;
            }
            lastLookupRef.current = "";
            ExceptionCapture.handle(err, { fallbackMessage: "Falha ao consultar CNPJ." });
        } finally {
            setLoading(false);
        }
    }, []);

    /** Esquece o último CNPJ consultado (ex.: ao limpar o formulário). */
    const reset = useCallback(() => {
        lastLookupRef.current = "";
    }, []);

    return { lookup, loading, reset };
}
