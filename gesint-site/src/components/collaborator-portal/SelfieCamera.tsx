"use client";

import {useEffect, useRef, useState, type RefObject} from "react";

export type CameraStatus = "off" | "starting" | "ready" | "blocked" | "unsupported";

/**
 * Câmera frontal para a selfie do ponto, ligada só enquanto `active`. Igual ao registro do ERP: vídeo ao vivo e
 * um quadro capturado na confirmação (nada de escolher foto da galeria).
 */
export function useSelfieCamera(active: boolean) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [status, setStatus] = useState<CameraStatus>("off");

    useEffect(() => {
        if (!active) return;
        let stream: MediaStream | null = null;
        let cancelled = false;
        const video = videoRef.current;
        if (!navigator.mediaDevices?.getUserMedia) {
            queueMicrotask(() => setStatus("unsupported"));
            return;
        }
        queueMicrotask(() => setStatus("starting"));
        navigator.mediaDevices
            .getUserMedia({video: {facingMode: "user", width: {ideal: 720}, height: {ideal: 720}}, audio: false})
            .then(async (media) => {
                if (cancelled) {
                    media.getTracks().forEach((track) => track.stop());
                    return;
                }
                stream = media;
                if (video) {
                    video.srcObject = media;
                    await video.play().catch(() => undefined);
                }
                setStatus("ready");
            })
            .catch(() => !cancelled && setStatus("blocked"));
        return () => {
            cancelled = true;
            stream?.getTracks().forEach((track) => track.stop());
            if (video) video.srcObject = null;
            setStatus("off");
        };
    }, [active]);

    return {videoRef, status, capture: () => captureFrame(videoRef.current)};
}

/** Quadro atual do vídeo em JPEG, pronto para o envio. */
function captureFrame(video: HTMLVideoElement | null): Promise<Blob | null> {
    if (!video || !video.videoWidth || !video.videoHeight) return Promise.resolve(null);
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
}

const STATUS_TEXT: Partial<Record<CameraStatus, string>> = {
    starting: "Abrindo a câmera…",
    blocked: "Sem acesso à câmera. Permita a câmera para este site no navegador e tente de novo.",
    unsupported: "Este navegador não abre a câmera. Use o Chrome ou o Safari atualizados.",
};

/** Prévia espelhada da câmera, com o aviso do estado enquanto não está pronta. */
export function SelfiePreview({videoRef, status}: {videoRef: RefObject<HTMLVideoElement | null>; status: CameraStatus}) {
    const text = STATUS_TEXT[status];
    return (
        <div className="cp-selfie">
            <video ref={videoRef} muted playsInline aria-label="Prévia da câmera para a foto do ponto" className="cp-selfie__video"/>
            {text ? (
                <p role="status" className="cp-selfie__status">
                    {text}
                </p>
            ) : null}
        </div>
    );
}
