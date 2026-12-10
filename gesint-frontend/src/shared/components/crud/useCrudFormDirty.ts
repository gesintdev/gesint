"use client";

import { useContext, useEffect, useId } from "react";

import { CrudFormDirtyContext } from "@/shared/components/crud/CrudFormDirtyContext";

/** Publica alterações não salvas do formulário para o guard central do CrudScreen. */
export function useCrudFormDirty(isDirty: boolean): void {
    const ctx = useContext(CrudFormDirtyContext);
    const sourceId = useId();

    useEffect(() => {
        if (!ctx) return;
        ctx.setFormDirty(sourceId, isDirty);
    }, [ctx, isDirty, sourceId]);

    useEffect(() => {
        if (!ctx) return;
        return () => ctx.setFormDirty(sourceId, false);
    }, [ctx, sourceId]);
}
