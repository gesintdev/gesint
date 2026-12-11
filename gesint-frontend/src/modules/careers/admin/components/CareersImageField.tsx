"use client";

import { useMutation } from "@tanstack/react-query";
import clsx from "clsx";
import { useId, useState } from "react";

import { careersPageService } from "@/modules/careers/admin/services/careers-page.service";
import { careersAssetUrl } from "@/modules/careers/shared/lib/careers-assets";
import { ImagePickerCard } from "@/shared/components/ui/ImagePickerCard";
import { ExceptionCapture } from "@/shared/exceptions";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
const MAX_BYTES = 5 * 1024 * 1024;
const FORMATS_LABEL = "PNG, JPG, WEBP ou GIF · até 5 MB";

type CareersImageFieldProps = {
    label: string;
    hint?: string;
    value?: string | null;
    onChange: (_objectId: string) => void;
    disabled?: boolean;
    /** Logo usa contain; fotos e capa usam cover. */
    fit?: "contain" | "cover";
    /** Proporção do cartão (CSS `aspect-ratio`). Padrão 16 / 9. */
    aspectRatio?: string;
    /** Limita a largura do cartão (ex.: foto quadrada de depoimento). */
    cardClassName?: string;
};

export function CareersImageField({
    label,
    hint,
    value,
    onChange,
    disabled,
    fit = "cover",
    aspectRatio,
    cardClassName,
}: CareersImageFieldProps) {
    const id = useId();
    const [error, setError] = useState<string | null>(null);
    const preview = careersAssetUrl(value);

    const upload = useMutation({
        mutationFn: (file: File) => careersPageService.uploadAsset(file),
        onSuccess: (asset) => {
            setError(null);
            onChange(asset.objectId);
        },
        onError: (err: unknown) => {
            setError(ExceptionCapture.handle(err, { fallbackMessage: "Não foi possível enviar a imagem." }).displayMessage);
        },
    });

    const handleFile = (file: File) => {
        if (!ACCEPT.split(",").includes(file.type)) {
            setError("Envie uma imagem PNG, JPG, WEBP ou GIF.");
            return;
        }
        if (file.size > MAX_BYTES) {
            setError("A imagem deve ter no máximo 5 MB.");
            return;
        }
        upload.mutate(file);
    };

    return (
        <div>
            <label htmlFor={id} className="gesint-label">
                {label}
            </label>
            <ImagePickerCard
                id={id}
                label={label.toLowerCase()}
                previewUrl={preview}
                fit={fit}
                aspectRatio={aspectRatio}
                accept={ACCEPT}
                emptyDescription={FORMATS_LABEL}
                loading={upload.isPending}
                disabled={disabled}
                invalid={Boolean(error)}
                className={clsx(cardClassName)}
                onFileSelect={handleFile}
                onRemove={() => {
                    setError(null);
                    onChange("");
                }}
            />
            {error ? <p className="gesint-error-text">{error}</p> : hint ? <p className="gesint-hint">{hint}</p> : null}
        </div>
    );
}
