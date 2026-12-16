import {Enter, LineReveal} from "@/components/motion";
import {Eyebrow} from "@/components/ui";

/** Título das páginas de acesso e de conteúdo: rótulo, título leve linha a linha e um apoio. Em `.site-dark`, claro. */
export function PageHeading({eyebrow, lines, description, size = "md"}: {eyebrow: string; lines: string[]; description: string; size?: "md" | "lg"}) {
    const titleSize = size === "lg" ? "text-page md:text-page-md xl:text-page-lg" : "text-page md:text-section";
    return (
        <>
            <Enter y={8}>
                <Eyebrow>{eyebrow}</Eyebrow>
            </Enter>
            <LineReveal lines={lines} delay={0.1} className={`site-page-title ${titleSize}`}/>
            <Enter delay={0.3}>
                <p className="site-page-lead">{description}</p>
            </Enter>
        </>
    );
}
