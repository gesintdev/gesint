"use client";

import Link from "next/link";
import {useRef} from "react";

import {StageCanvas} from "@/components/home/StageCanvas";
import {Enter, LineReveal} from "@/components/motion";
import {links} from "@/lib/links";

export type AccessStageContent = {
    eyebrow: string;
    lines: string[];
    points: string[];
};

/**
 * Painel navy das páginas de entrada no desktop: a mesma luz e o G de metal do topo da home (StageCanvas),
 * o logo claro, a mensagem da área e o que ela oferece. No celular não aparece (a página fica só no formulário).
 */
export function AccessStage({eyebrow, lines, points}: AccessStageContent) {
    const gRef = useRef<HTMLDivElement>(null);
    return (
        <div className="access-stage">
            <StageCanvas gRef={gRef} className="absolute inset-0"/>
            {/* Lugar do G (desenhado pelo StageCanvas): grande, à direita, inteiro dentro do painel. */}
            <div ref={gRef} aria-hidden className="pointer-events-none absolute top-[6%] right-[3%] aspect-[848/1264] h-[74%]"/>

            <div className="relative flex h-full flex-col justify-between p-10 xl:p-14 short:p-9">
                <Link href={links.home} aria-label="Gesint — voltar ao início" className="w-fit">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/brand/gesint-logo-blue.svg" alt="" width={307} height={100} className="h-7 w-auto brightness-0 invert"/>
                </Link>

                <div className="max-w-[30rem]">
                    <Enter y={8}>
                        <p className="stage-eyebrow">{eyebrow}</p>
                    </Enter>
                    <LineReveal lines={lines} delay={0.15} as="p" className="access-stage__title"/>
                    <Enter delay={0.45}>
                        <ul className="mt-10 grid gap-3 short:mt-7">
                            {points.map((point) => (
                                <li key={point} className="flex items-center gap-3 text-ui text-white/75">
                                    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-brand-light shadow-[0_0_12px_rgb(45_168_247/0.8)]"/>
                                    {point}
                                </li>
                            ))}
                        </ul>
                    </Enter>
                </div>
            </div>
        </div>
    );
}
