"use client";

import clsx from "clsx";
import { type DragEvent, useRef, useState } from "react";

import { ImagePlus, Loader2, Trash2, Upload } from "@/shared/components/icons";

export type ImagePickerCardProps = {
    /** URL da imagem atual (salva ou prévia local). Vazio mostra o estado de envio. */
    previewUrl?: string | null;
    /** `contain` para logomarcas (fundo quadriculado mostra a transparência); `cover` para fotos. */
    fit?: "contain" | "cover";
    /** Proporção do cartão em CSS `aspect-ratio` (ex.: "16 / 9", "3 / 1", "1 / 1"). */
    aspectRatio?: string;
    /** Tipos aceitos no seletor de arquivo (atributo `accept`). */
    accept: string;
    /** Texto principal do estado vazio. */
    emptyTitle?: string;
    /** Linha de apoio do estado vazio (formatos, tamanho). */
    emptyDescription?: string;
    /** Nome do campo para leitores de tela (ex.: "logomarca"). */
    label: string;
    loading?: boolean;
    disabled?: boolean;
    invalid?: boolean;
    id?: string;
    className?: string;
    onFileSelect: (_file: File) => void;
    onRemove?: () => void;
};

/**
 * Cartão clicável para escolher uma imagem: clique ou arraste um arquivo. Com imagem, mostra a prévia,
 * "Trocar imagem" no hover e o botão de remover no canto (mesmo visual do `ProfilePhotoField`).
 * O envio e a validação do arquivo ficam com quem usa.
 */
export function ImagePickerCard({
    previewUrl,
    fit = "cover",
    aspectRatio = "16 / 9",
    accept,
    emptyTitle = "Clique ou arraste uma imagem",
    emptyDescription,
    label,
    loading = false,
    disabled = false,
    invalid = false,
    id,
    className,
    onFileSelect,
    onRemove,
}: ImagePickerCardProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const hasImage = Boolean(previewUrl);
    const blocked = disabled || loading;

    const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
        event.preventDefault();
        setDragging(false);
        if (blocked) return;
        const file = event.dataTransfer.files?.[0];
        if (file) onFileSelect(file);
    };

    return (
        <div
            className={clsx(
                "gesint-image-picker",
                hasImage && "gesint-image-picker--filled",
                fit === "contain" && "gesint-image-picker--contain",
                dragging && "gesint-image-picker--dragging",
                invalid && "gesint-image-picker--invalid",
                disabled && "gesint-image-picker--disabled",
                className,
            )}
            style={{ aspectRatio }}
        >
            <button
                id={id}
                type="button"
                disabled={blocked}
                aria-label={hasImage ? `Trocar ${label}` : `Enviar ${label}`}
                aria-busy={loading || undefined}
                className="gesint-image-picker__trigger"
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                    event.preventDefault();
                    if (!blocked) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
            >
                {hasImage ? (
                    <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={previewUrl ?? ""} alt="" className="gesint-image-picker__image" draggable={false} />
                        <span className="gesint-image-picker__overlay" aria-hidden>
                            <Upload className="size-4" strokeWidth={2} />
                            Trocar imagem
                        </span>
                    </>
                ) : (
                    <span className="gesint-image-picker__empty">
                        <span className="gesint-image-picker__empty-icon" aria-hidden>
                            <ImagePlus className="size-5" strokeWidth={1.75} />
                        </span>
                        <span className="gesint-image-picker__empty-title">{emptyTitle}</span>
                        {emptyDescription ? (
                            <span className="gesint-image-picker__empty-description">{emptyDescription}</span>
                        ) : null}
                    </span>
                )}
                {loading ? (
                    <span className="gesint-image-picker__loading" aria-hidden>
                        <Loader2 className="size-5 animate-spin" />
                    </span>
                ) : null}
            </button>

            {hasImage && onRemove && !blocked ? (
                <button
                    type="button"
                    className="gesint-image-picker__remove"
                    aria-label={`Remover ${label}`}
                    title={`Remover ${label}`}
                    onClick={onRemove}
                >
                    <Trash2 className="size-4" strokeWidth={2} />
                </button>
            ) : null}

            <input
                ref={inputRef}
                type="file"
                accept={accept}
                className="hidden"
                tabIndex={-1}
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) onFileSelect(file);
                    event.target.value = "";
                }}
            />
        </div>
    );
}
