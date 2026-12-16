"use client";

import {motion, useMotionValue, useReducedMotion, useScroll, useTransform} from "framer-motion";
import {useEffect, useRef, type ReactNode} from "react";

import {EASE} from "@/components/motion";
import {Eyebrow, SectionTitle} from "@/components/ui";
import {links} from "@/lib/links";
import {registerPinnedZone} from "@/lib/page-scroll";
import {DESKTOP_QUERY, useMediaQuery} from "@/lib/use-media-query";

type Product = {
    name: string;
    title: [string, string];
    description: string;
    items: string[];
    icon: ReactNode;
    /** Painel escuro (o navy do palco), para alternar o ritmo do trilho. */
    dark?: boolean;
};

/** Traço dos ícones grandes: cada caminho se desenha quando o painel entra na tela. */
function Stroke({d}: {d: string}) {
    return (
        <motion.path
            d={d}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.1}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{pathLength: 0}}
            whileInView={{pathLength: 1}}
            viewport={{once: true, amount: 0.4}}
            transition={{duration: 1.8, ease: EASE}}
        />
    );
}

const products: Product[] = [
    {
        name: "Departamento pessoal",
        title: ["Organização para as rotinas", "que não podem esperar."],
        description: "Admissão, férias, afastamentos e folha num fluxo só, com os documentos no lugar certo.",
        items: ["Admissões e documentos", "Férias e afastamentos", "Rotinas do colaborador"],
        icon: (
            <>
                <Stroke d="M6 2.5h8.5l4.5 4.5v14a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z"/>
                <Stroke d="M14.5 2.5V7H19"/>
                <Stroke d="M8.5 11.5h7M8.5 14.5h7M8.5 17.5h4.5"/>
            </>
        ),
    },
    {
        name: "Recursos humanos",
        title: ["Mais proximidade com as pessoas.", "Mais espaço para o seu time."],
        description: "Recrutamento, experiência, desenvolvimento e comunicação, do primeiro contato ao dia a dia.",
        items: ["Informações dos colaboradores", "Jornada na empresa", "Comunicação com as pessoas"],
        dark: true,
        icon: (
            <>
                <Stroke d="M9 11a3.25 3.25 0 1 0 0-6.5A3.25 3.25 0 0 0 9 11z"/>
                <Stroke d="M2.5 20c.6-3.6 3.2-5.75 6.5-5.75s5.9 2.15 6.5 5.75"/>
                <Stroke d="M16 10.5a2.6 2.6 0 1 0-1-5"/>
                <Stroke d="M17 14.3c2.3.5 3.9 2.4 4.4 5.2"/>
            </>
        ),
    },
    {
        name: "Gestão de ponto",
        title: ["A jornada acompanhada de perto,", "antes de virar passivo."],
        description: "Registro de qualquer aparelho, banco de horas e os limites da CLT conferidos enquanto o dia acontece.",
        items: ["Banco de horas e espelho de ponto", "Limites da CLT em tempo real", "Avisos ao colaborador e ao RH"],
        icon: (
            <>
                <Stroke d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"/>
                <Stroke d="M12 7v5l3.5 2"/>
            </>
        ),
    },
];

/**
 * Soluções em trilho: no desktop a seção fica presa na tela e a rolagem para baixo faz os painéis (abertura,
 * DP, RH e ponto) passarem de lado. No celular, os painéis ficam empilhados. Com "reduzir movimento", também.
 */
export function SolutionStory() {
    const sectionRef = useRef<HTMLElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const isDesktop = useMediaQuery(DESKTOP_QUERY);
    const reduce = useReducedMotion();
    const rail = Boolean(isDesktop) && !reduce;

    const {scrollYProgress} = useScroll({target: sectionRef, offset: ["start start", "end end"]});
    const distance = useMotionValue(0);
    // Durante a ida automática por um link (page-scroll), o trilho fica parado onde estava: a página atravessa
    // o trecho preso sem o carrossel passar de lado.
    const frozenAt = useMotionValue<number | null>(null);
    const at = () => frozenAt.get() ?? scrollYProgress.get();
    const x = useTransform(() => -at() * distance.get());
    const progress = useTransform(() => at());

    useEffect(() => {
        const section = sectionRef.current;
        if (!section || !rail) return;
        return registerPinnedZone({
            range: () => {
                const top = section.getBoundingClientRect().top + window.scrollY;
                return {start: top, end: top + section.offsetHeight - window.innerHeight};
            },
            freeze: (frozen) => frozenAt.set(frozen ? scrollYProgress.get() : null),
        });
    }, [rail, frozenAt, scrollYProgress]);

    // Quanto o trilho precisa andar: a largura dele menos a da tela.
    useEffect(() => {
        const track = trackRef.current;
        if (!track || !rail) return;
        const measure = () => distance.set(Math.max(0, track.scrollWidth - window.innerWidth));
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(track);
        window.addEventListener("resize", measure);
        return () => {
            observer.disconnect();
            window.removeEventListener("resize", measure);
        };
    }, [rail, distance]);

    return (
        <section id="solucoes" ref={sectionRef} className={`scroll-mt-20 ${rail ? "h-[400vh]" : ""}`}>
            <div className={rail ? "sticky top-0 flex h-screen flex-col justify-center overflow-hidden" : ""}>
                <motion.div
                    ref={trackRef}
                    style={rail ? {x} : undefined}
                    className={rail ? "flex w-max items-center gap-8 px-page-x" : "grid gap-5 px-5 py-16 md:px-10"}
                >
                    <div className={rail ? "w-[34vw] shrink-0 pr-12" : "pb-6"}>
                        <Eyebrow>SOLUÇÕES QUE TRABALHAM JUNTAS</Eyebrow>
                        <SectionTitle className="mt-5" lines={["Do operacional ao humano.", "Tudo se conecta."]}/>
                        <p className="mt-6 max-w-[360px] text-lead text-muted">
                            Um só cadastro e uma só visão: DP, RH e ponto falam a mesma língua.
                        </p>
                    </div>
                    {products.map((product, index) => (
                        <ProductPanel key={product.name} product={product} index={index} rail={rail}/>
                    ))}
                </motion.div>

                {rail ? (
                    <div className="absolute inset-x-page-x bottom-10 h-px bg-line">
                        <motion.span className="absolute inset-0 origin-left bg-brand" style={{scaleX: progress}}/>
                    </div>
                ) : null}
            </div>
        </section>
    );
}

function ProductPanel({product, index, rail}: {product: Product; index: number; rail: boolean}) {
    const tone = product.dark ? "solution-panel solution-panel--dark" : "solution-panel";
    return (
        <article className={`${tone} ${rail ? "h-[min(74vh,640px)] w-[min(72vw,1040px)] shrink-0" : ""}`}>
            <div className="flex h-full flex-col justify-between gap-10">
                <div className="flex items-start justify-between gap-6">
                    <span aria-hidden className="solution-panel__number">{String(index + 1).padStart(2, "0")}</span>
                    <svg viewBox="0 0 24 24" aria-hidden className="solution-panel__icon">
                        {product.icon}
                    </svg>
                </div>
                <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-end lg:gap-14">
                    <div>
                        <p className="solution-panel__eyebrow">{product.name}</p>
                        <h3 className="solution-panel__title">
                            {product.title.join(" ")}
                        </h3>
                    </div>
                    <div>
                        <p className="solution-panel__text">{product.description}</p>
                        <div aria-hidden className="solution-panel__divider mt-6"/>
                        <ul className="mt-5 flex flex-col gap-3">
                            {product.items.map((item) => (
                                <li key={item} className="solution-panel__item">
                                    <span aria-hidden className="w-6 shrink-0 text-brand">—</span>
                                    {item}
                                </li>
                            ))}
                        </ul>
                        <a href={links.features} className="solution-panel__link group/link">
                            Conhecer solução
                            <span aria-hidden className="ml-1.5 transition-transform duration-300 group-hover/link:translate-x-0.5">
                                →
                            </span>
                        </a>
                    </div>
                </div>
            </div>
        </article>
    );
}
